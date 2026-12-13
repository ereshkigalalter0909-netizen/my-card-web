import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { BlobPreconditionFailedError } from '@vercel/blob'
import { cloudWorld } from '../server/cloud-world.ts'
import { readSession, signSession } from '../server/cloud-session.ts'
import { discordGate } from '../server/discord.ts'

test('云端登录 · 实例切换、过期与签名校验', async t => {
  const secret = randomUUID()
  const identity = { name: 'author', id: '10000000000000001', expires: Date.now() + 60000 }
  const token = signSession(identity, secret)
  assert.deepEqual(readSession(token, secret), identity)
  assert.equal(readSession(token, randomUUID()), undefined)
  assert.equal(readSession(token + 'x', secret), undefined)
  assert.equal(readSession(signSession({ ...identity, expires: 1 }, secret), secret), undefined)
  const config = { VERCEL: '1', DISCORD_REDIRECT_URI: 'https://example.org/api/auth/discord/callback',
    DISCORD_CLIENT_ID: 'test', DISCORD_CLIENT_SECRET: secret, DISCORD_ADMIN_IDS: identity.id }
  const server = createServer((req,res) => {
    void discordGate(config, new Set())(req, res, () => res.end())
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => { server.close() })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const session = () => fetch('http://127.0.0.1:' + address.port + '/api/auth/session',
    { headers: { cookie: '__Host-zt_session=' + token } }).then(r => r.json())
  assert.deepEqual(await session(), { name: 'author', admin: true })
  config.DISCORD_ADMIN_IDS = ''
  assert.deepEqual(await session(), { name: 'author' })
})

test('云端世界书 · 冷启动、私有存储与条件写入冲突', async t => {
  let bytes: Buffer | undefined
  let etag: string | undefined
  let conflict = false
  let changed = false
  const storage = {
    async head() { return { etag: changed ? '"other"' : etag } },
    async get(_path: string, options: { access: string; useCache: boolean; ifNoneMatch?: string }) {
      assert.equal(options.access, 'private')
      assert.equal(options.useCache, false)
      if (!bytes) return null
      if (options.ifNoneMatch === etag) return { statusCode: 304 }
      return { statusCode: 200, blob: { etag: 'W/' + etag }, stream: new Response(bytes).body }
    },
    async put(_path: string, next: Buffer, options: { access: string; ifMatch?: string }) {
      assert.equal(options.access, 'private')
      assert.equal(options.ifMatch, etag)
      if (conflict) throw new BlobPreconditionFailedError()
      bytes = next
      etag = '"' + randomUUID() + '"'
      return { etag }
    },
  } as unknown as Parameters<typeof cloudWorld>[0]
  let handle = cloudWorld(storage)
  const server = createServer((req,res) => {
    void handle(req, res, new URL(req.url!, 'http://localhost'), 'author')
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  t.after(() => { server.close() })
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const base = 'http://127.0.0.1:' + address.port
  const book = await (await fetch(base + '/api/author')).json() as { versions: { revision: string }[]; entries: unknown[] }
  const publish = () => fetch(base + '/api/author/publish', {method:'POST',headers:{'content-type':'application/json'},
    body: JSON.stringify({ revision:book.versions[0].revision, entries:book.entries.slice(0,1) })})
  handle = cloudWorld(storage)
  changed = true
  assert.equal((await publish()).status,409)
  changed = false
  conflict = true
  assert.equal((await publish()).status,409)
  conflict = false
  assert.equal((await publish()).status,200)
  handle = cloudWorld(storage)
  const live = await (await fetch(base + '/api/world')).json() as { version: number; entries: unknown[] }
  assert.equal(live.version,1)
  assert.equal(live.entries.length,1)
})
