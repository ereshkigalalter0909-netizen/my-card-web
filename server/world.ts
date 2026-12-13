import { DatabaseSync } from 'node:sqlite'
import { createHash, randomUUID } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import type { IncomingMessage, ServerResponse } from 'node:http'

const defaultPath = '.world-data/world.sqlite'
const maxBytes = 12 * 1024 * 1024
type Entry = { uid: number; folder?: string; portrait?: string; character?: string; disable?: boolean }
type Version = { version: number; revision: string; updated: number; author: string; note: string; count: number }
class Invalid extends Error {}

async function read(req: IncomingMessage) {
  const chunks: Buffer[] = []
  let bytes = 0
  for await (const chunk of req) {
    bytes += chunk.length
    if (bytes > maxBytes) throw new Invalid('文件超过 12 MB。')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks)
}

function validate(entries: unknown, db: DatabaseSync): asserts entries is Entry[] {
  if (!Array.isArray(entries) || !entries.length || entries.length > 5000) throw new Invalid('世界书应包含 1 至 5000 条记录。')
  const ids = new Set<number>()
  const characters = new Set<string>()
  const image = db.prepare('SELECT 1 FROM portraits WHERE hash=?')
  for (const e of entries) {
    if (!e || !Number.isSafeInteger(e.uid) || e.uid < 0 || ids.has(e.uid)) throw new Invalid('条目编号无效或重复。')
    ids.add(e.uid)
    const keys = (arr: unknown) => Array.isArray(arr) && arr.every(v => typeof v === 'string' && v.length <= 1024)
    if (typeof e.content !== 'string' || typeof e.comment !== 'string' || !keys(e.key) || !keys(e.keysecondary) ||
        ['constant','disable','selective','useProbability','caseSensitive','matchWholeWords','excludeRecursion','preventRecursion','excluded']
          .some(k => e[k] != null && typeof e[k] !== 'boolean') ||
        ['probability','order','position','depth','scanDepth','delayUntilRecursion'].some(k =>
          e[k] != null && !(k === 'delayUntilRecursion' && typeof e[k] === 'boolean') && (!Number.isSafeInteger(e[k]) || e[k] < 0)) ||
        e.probability > 100 || e.position > 7 || ![0,1,2,3].includes(e.selectiveLogic ?? 0) ||
        ['folder','character','portrait'].some(k => e[k] != null && (typeof e[k] !== 'string' || e[k].length > 128))) {
      throw new Invalid('请检查条目 #' + e.uid + ' 的内容、关键词和触发参数。')
    }
    if (e.portrait) {
      const name = e.character?.trim()
      if (!name || characters.has(name)) throw new Invalid('请为每张立绘填写唯一的角色姓名。')
      if (!image.get(e.portrait)) throw new Invalid('条目 #' + e.uid + ' 的立绘已失效，请重新上传。')
      characters.add(name)
    }
  }
}

function pruneHistory(db: DatabaseSync) {
  // Count the current release and V0, but never the shared draft (-1).
  db.exec(`DELETE FROM books WHERE version IN (
    SELECT version FROM books WHERE version >= 0 ORDER BY version DESC LIMIT -1 OFFSET 5
  )`)
}

function openStore(path: string) {
  mkdirSync(dirname(path), { recursive: true })
  const db = new DatabaseSync(path)
  db.exec(`
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS books (
      version INTEGER PRIMARY KEY, revision TEXT NOT NULL, updated INTEGER NOT NULL,
      author TEXT NOT NULL, note TEXT NOT NULL, count INTEGER NOT NULL, content TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS portraits (hash TEXT PRIMARY KEY, mime TEXT NOT NULL, data BLOB NOT NULL, published INTEGER DEFAULT 0);
  `)
  pruneHistory(db)
  return db
}

function imageMime(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR') return 'image/png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  throw new Invalid('仅支持 PNG、JPG、WebP 立绘。')
}

// One shared draft (-1). Releases including the original (0) are immutable.
export function worldApi(path = defaultPath, persist?: () => Promise<boolean>) {
  let store: DatabaseSync | undefined
  return async (req: IncomingMessage, res: ServerResponse, url: URL, author: string | null) => {
    const route = url.pathname
    const get = req.method === 'GET'
    const send = (status: number, value?: unknown) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(value))
    }
    const conflict = () => send(409, { error: '另一个窗口已更新世界书。请先导出当前修改，再刷新页面。' })
    res.setHeader('X-Content-Type-Options', 'nosniff')
    try {
      if (!store && !existsSync(path) && route === '/api/world' && get) return send(204)
      const db = store ??= openStore(path)
      const asset = route.match(/^\/api\/world\/portrait\/([a-f0-9]{64})$/)
      if (get && asset) {
        const row = db.prepare('SELECT mime,data FROM portraits WHERE hash=? AND (published=1 OR ?=1)').get(asset[1], author ? 1 : 0)
        if (!row) return send(404)
        res.writeHead(200, { 'Content-Type': String(row.mime), 'Content-Security-Policy': "default-src 'none'" })
        return res.end(row.data as Uint8Array)
      }
      if (get && route === '/api/world') {
        const head = db.prepare('SELECT version,revision FROM books WHERE version>0 ORDER BY version DESC LIMIT 1').get()
        if (!head) return send(204)
        if (url.searchParams.get('revision') === head.revision) return send(304)
        const row = db.prepare('SELECT content FROM books WHERE version=?').get(head.version)!
        return send(200, { ...head, entries: JSON.parse(String(row.content)) })
      }
      if (!author) return send(403)
      if (route === '/api/author/portrait' && req.method === 'POST') {
        const bytes = await read(req)
        const hash = createHash('sha256').update(bytes).digest('hex')
        db.prepare('INSERT OR IGNORE INTO portraits(hash,mime,data) VALUES (?,?,?)').run(hash, imageMime(bytes), bytes)
        if (persist && !await persist()) return conflict()
        return send(200, { hash })
      }
      const save = db.prepare('INSERT INTO books VALUES(?,?,?,?,?,?,?)')
      const history = () => db.prepare('SELECT version,revision,updated,author,note,count FROM books ORDER BY (version=-1) DESC, version DESC').all() as Version[]
      if (get && route === '/api/author') {
        if (!history().length) {
          const entries = JSON.parse(readFileSync('src/card/world.json', 'utf8'))
          validate(entries, db)
          save.run(0, randomUUID(), Date.now(), author, '初始内置世界书', entries.length, JSON.stringify(entries))
          if (persist && !await persist()) return conflict()
        }
        const versions = history()
        const row = db.prepare('SELECT content FROM books WHERE version=?').get(versions[0].version)!
        return send(200, { versions, entries: JSON.parse(String(row.content)) })
      }
      const version = route.match(/^\/api\/author\/version\/(\d+)$/)
      if (get && version) {
        const row = db.prepare('SELECT content FROM books WHERE version=?').get(Number(version[1]))
        return row ? send(200, JSON.parse(String(row.content))) : send(404)
      }
      const publish = route === '/api/author/publish'
      if (req.method !== 'POST' || (!publish && route !== '/api/author/draft')) return send(404)
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') return send(415)
      const data = JSON.parse((await read(req)).toString('utf8'))
      validate(data?.entries, db)
      const note = typeof data.note === 'string' ? data.note.trim().slice(0, 120) : ''
      db.exec('BEGIN IMMEDIATE')
      try {
        const versions = history()
        if (!versions.length || versions[0].revision !== data.revision) {
          db.exec('ROLLBACK')
          return conflict()
        }
        const number = publish ? versions.find(v => v.version >= 0)!.version + 1 : -1
        db.exec('DELETE FROM books WHERE version=-1')
        save.run(number, randomUUID(), Date.now(), author, note, data.entries.length, JSON.stringify(data.entries))
        if (publish) {
          const mark = db.prepare('UPDATE portraits SET published=1 WHERE hash=?')
          for (const e of data.entries) if (e.portrait) mark.run(e.portrait)
          pruneHistory(db)
        }
        db.exec('COMMIT')
      } catch (error) {
        db.exec('ROLLBACK')
        throw error
      }
      if (persist && !await persist()) return conflict()
      return send(200, history())
    } catch (error) {
      if (error instanceof Invalid || error instanceof SyntaxError) return send(400, { error: error.message })
      console.error('World book storage failed', error instanceof Error ? error.name : 'error')
      return send(500, { error: '世界书读写失败，请检查服务器存储。' })
    } finally {
      if (persist) {
        store?.close()
        store = undefined
      }
    }
  }
}
