import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { discordGate } from '../server/discord.ts'
import { worldApi } from '../server/world.ts'

type Version = { revision: string; version: number }
type Book = { entries: { character?: string }[] }
async function json<T>(result: Promise<Response>) {
  const response = await result
  assert.equal(response.status, 200)
  return await response.json() as T
}

test('世界书 · 管理员、草稿隔离、发布、并发、立绘和回滚', async t => {
  const accounts = ['10000000000000001','10000000000000002','10000000000000003']
  let user = ''
  const discord: typeof fetch = async url => Response.json(String(url).endsWith('token') ? { access_token: 'test' }
    : String(url).includes('guilds') ? [{ id: '1380075940285124724' }] : { id: user, username: 'same-name' })
  const server = createServer()
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => { server.close() })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const base = 'http://127.0.0.1:' + address.port
  const gate = discordGate({ DISCORD_CLIENT_ID: 'test', DISCORD_CLIENT_SECRET: 'test',
    DISCORD_REDIRECT_URI: base + '/api/auth/discord/callback', DISCORD_ADMIN_IDS: accounts.slice(0,2).join(',')
  }, 'dev', discord, worldApi(':memory:'))
  server.on('request', (req,res) => gate(req,res, () => res.end('game')))
  const get = (path: string, cookie = '') => fetch(base + path, { headers: { cookie }, redirect: 'manual' })
  async function login(id: string) {
    user = id
    const start = await get('/api/auth/discord')
    const cookie = start.headers.get('set-cookie')!.split(';')[0]
    const state = new URL(start.headers.get('location')!).searchParams.get('state')
    const res = await get('/api/auth/discord/callback?state=' + state + '&code=test', cookie)
    return res.headers.getSetCookie().find(s => s.startsWith('zt_session='))!.split(';')[0]
  }
  const admin = await login(accounts[0]), other = await login(accounts[1]), player = await login(accounts[2])
  const post = (path: string, body: unknown, cookie = admin, origin = base) => fetch(base + '/api/author/' + path, {
    method: 'POST', headers: { cookie, origin, 'content-type': 'application/json' },
    body: body instanceof Buffer ? body : JSON.stringify(body),
  })
  assert.equal((await get('/api/world')).status, 401)
  assert.equal((await get('/api/author', player)).status, 403)
  assert.equal((await post('publish', {}, player)).status, 403)
  assert.equal((await post('draft', {}, admin, 'https://example.org')).status, 403)
  assert.equal((await json<{ admin: boolean }>(get('/api/auth/session', other))).admin, true)
  const initial = await json<Book & { versions: Version[] }>(get('/api/author', admin))
  assert.equal(initial.entries.length, 320)
  assert.equal(initial.versions[0].version, 0)
  assert.equal((await post('portrait', Buffer.from('<svg/>'))).status, 400)
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  const { hash } = await json<{ hash: string }>(post('portrait', png))
  const image = '/api/world/portrait/' + hash
  assert.equal((await get(image, player)).status, 404)
  assert.equal((await get(image, other)).status, 200)
  const entry = { ...initial.entries[0], uid: 10000, character: '测试', portrait: hash, folder: '人物' }
  const draft = { revision: initial.versions[0].revision, entries: [...initial.entries, entry], note: '新增人物' }
  assert.equal((await post('publish', { ...draft, entries: [entry, entry] })).status, 400)
  const saved = await json<Version[]>(post('draft', draft))
  assert.equal(saved[0].version, -1)
  assert.equal((await get('/api/world', player)).status, 204)
  assert.equal((await post('publish', draft, other)).status, 409)
  const release = await json<Version[]>(post('publish', { ...draft, revision: saved[0].revision }, other))
  assert.equal(release[0].version, 1)
  assert.equal((await json<Book>(get('/api/world', player))).entries.at(-1)?.character, '测试')
  assert.equal((await get('/api/world?revision=' + release[0].revision, player)).status, 304)
  assert.equal((await get(image, player)).headers.get('content-type'), 'image/png')
  const original = await json<Book["entries"]>(get('/api/author/version/0', admin))
  const restored = await json<Version[]>(post('publish', { revision: release[0].revision, entries: original }))
  assert.deepEqual(restored.map((r: {version:number}) => r.version), [2,1,0])
  assert.equal((await json<Book>(get('/api/world', player))).entries.length, 320)
  assert.equal((await json<Book["entries"]>(get('/api/author/version/1', admin))).length, 321)

  let versions = restored
  for (let n = 3; n <= 5; n++) {
    versions = await json<Version[]>(post('publish', { revision: versions[0].revision, entries: [entry] }))
  }
  assert.deepEqual(versions.map(v => v.version), [5,4,3,2,1])
  assert.equal((await get('/api/author/version/0', admin)).status, 404)
  const oldest = await json<Book['entries']>(get('/api/author/version/1', admin))
  const pending = await json<Version[]>(post('draft', { revision: versions[0].revision, entries: oldest }))
  assert.deepEqual(pending.map(v => v.version), [-1,5,4,3,2,1])
  assert.equal((await post('publish', { revision: versions[0].revision, entries: oldest }, other)).status, 409)
  assert.equal((await get('/api/author/version/1', admin)).status, 200)
  const rollback = await json<Version[]>(post('publish', { revision: pending[0].revision, entries: oldest }))
  assert.deepEqual(rollback.map(v => v.version), [6,5,4,3,2])
  assert.equal((await get('/api/author/version/1', admin)).status, 404)
  assert.equal((await json<Book>(get('/api/world', player))).entries.length, 321)
  const reloaded = await json<{ versions: Version[] }>(get('/api/author', other))
  assert.deepEqual(reloaded.versions, rollback)
})

