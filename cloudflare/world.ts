import type { D1Database } from '@cloudflare/workers-types'
import { Buffer } from 'node:buffer'
import { Invalid, maxBytes, imageMime, validate } from '../server/world-validation.ts'

const history = 'SELECT version,revision,updated,author,note,count FROM books ORDER BY (version=-1) DESC, version DESC'
const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'private, no-store' }
const empty = (status: number) => new Response(null, { status, headers })
const error = (message: string, status: number) => Response.json({ error: message }, { status, headers })
const conflict = () => error('世界书已在另一窗口更新。请先导出当前修改，再刷新页面。',409)
type Version = { version: number; revision: string }

function chunks(text: string) {
  const result = []
  for (let i=0; i<text.length;) {
    let end = i + 128000
    if (/[\uD800-\uDBFF]/.test(text.charAt(end-1))) end--
    result.push(text.slice(i,end))
    i=end
  }
  return result
}

export async function world(request: Request, db: D1Database, author?: string) {
  const url = new URL(request.url)
  const path = url.pathname
  const asset = path.match(/^\/api\/world\/portrait\/([a-f0-9]{64})$/)
  if (asset && request.method === 'GET') {
    const image = await db.prepare('SELECT mime FROM portraits WHERE hash=? AND (published=1 OR ?=1)').bind(asset[1],author?1:0).first<string>('mime')
    if (!image) return empty(404)
    const data = await db.prepare('SELECT content FROM portrait_parts WHERE hash=? ORDER BY part').bind(asset[1]).raw<string[]>()
    return new Response(Buffer.from(data.flat().join(''),'base64'), { headers: {
      'Content-Type': image, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
    } })
  }
  const get = request.method === 'GET'
  const publicBook = path === '/api/world' && get
  if (!publicBook && !author) return empty(403)
  if (!get && (request.method !== 'POST' || request.headers.get('origin') !== url.origin)) return empty(403)
  if (path === '/api/author/portrait' && !get) {
    const bytes = Buffer.from(await request.arrayBuffer())
    if (bytes.length > maxBytes) return error('图片不能超过 12 MB。',413)
    const mime = imageMime(bytes)
    const hash = Buffer.from(await crypto.subtle.digest('SHA-256',bytes)).toString('hex')
    await db.batch([
      db.prepare('INSERT OR IGNORE INTO portraits(hash,mime) VALUES(?,?)').bind(hash,mime),
      ...chunks(bytes.toString('base64')).map((s,i)=>db.prepare('INSERT OR IGNORE INTO portrait_parts VALUES(?,?,?)').bind(hash,i,s)),
    ])
    return Response.json({ hash }, { headers })
  }
  const versions = (await db.prepare(history).all<Version>()).results
  const current = versions.find(v => v.version >= 0)
  if (publicBook && !current?.version) return empty(204)
  if (!current) return error('请先导入初始世界书。',503)
  if (get) {
    const version = path.match(/^\/api\/author\/version\/(\d+)$/)
    if (!publicBook && !version && path !== '/api/author') return empty(404)
    const row = publicBook ? current : version ? versions.find(v => v.version === Number(version[1])) : versions[0]
    if (!row) return empty(404)
    if (publicBook && url.searchParams.get('revision') === row.revision) return empty(304)
    const parts = await db.prepare('SELECT content FROM book_parts WHERE revision=? ORDER BY part').bind(row.revision).raw<string[]>()
    if (!parts.length) return conflict()
    const content = parts.flat().join('')
    if (version) return new Response(content,{headers})
    const meta = publicBook ? {version:row.version,revision:row.revision} : {versions}
    return new Response(JSON.stringify(meta).slice(0,-1) + ',"entries":' + content + '}', {headers})
  }

  const publish = path === '/api/author/publish'
  if (!publish && path !== '/api/author/draft') return empty(404)
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json') return empty(415)
  const body = await request.arrayBuffer()
  if (body.byteLength > maxBytes) return error('文件超过 12 MB。',413)
  const data = JSON.parse(new TextDecoder().decode(body))
  if (data?.revision !== versions[0].revision) return conflict()
  const images = new Set((await db.prepare('SELECT hash FROM portraits').raw<string[]>()).flat())
  const entries: unknown = data.entries
  validate(entries,hash=>images.has(hash))
  const note = typeof data.note === 'string' ? data.note.trim().slice(0,120) : ''
  const revision = crypto.randomUUID()
  const statements = [
    db.prepare('INSERT INTO revision_guard SELECT (SELECT revision FROM books ORDER BY (version=-1) DESC,version DESC LIMIT 1)=?').bind(data.revision),
    db.prepare('DELETE FROM revision_guard'),
    db.prepare('DELETE FROM books WHERE version=-1'),
    db.prepare('INSERT INTO books VALUES(?,?,?,?,?,?)').bind(publish ? current.version+1 : -1,revision,Date.now(),author,note,entries.length),
    ...chunks(JSON.stringify(entries)).map((s,i)=>db.prepare('INSERT INTO book_parts VALUES(?,?,?)').bind(revision,i,s)),
  ]
  if (publish) {
    for (const e of entries) if (e.portrait) statements.push(db.prepare('UPDATE portraits SET published=1 WHERE hash=?').bind(e.portrait))
    statements.push(db.prepare('DELETE FROM books WHERE version IN (SELECT version FROM books WHERE version>=0 ORDER BY version DESC LIMIT -1 OFFSET 5)'))
  }
  statements.push(db.prepare(history))
  try {
    const result = await db.batch(statements)
    return Response.json(result.at(-1)!.results,{headers})
  } catch (cause) {
    if (String(cause).includes('stale_revision')) return conflict()
    throw cause
  }
}

export function worldError(cause: unknown) {
  if (cause instanceof Invalid || cause instanceof SyntaxError) return error(cause.message,400)
  return error('世界书读写失败，请稍后重试。',503)
}
