import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { D1Database } from '@cloudflare/workers-types'
import worker from '../cloudflare/index.ts'
import { signSession } from '../server/cloud-session.ts'

const origin = 'https://example.org'
const key = crypto.randomUUID()
const env = {
  DISCORD_CLIENT_ID: '123456789',
  DISCORD_CLIENT_SECRET: key,
  DISCORD_ADMIN_IDS: '1,2',
  ASSETS: { fetch: async () => new Response('asset') },
  DB: {} as D1Database,
}
const call = (path: string, cookie = '') =>
  worker.fetch(new Request(origin + path, { headers: { Cookie: cookie } }), env)
function login(id: string) {
  return '__Host-zt_session=' + signSession({ name: 'Tester', id, expires: Date.now() + 60000 }, key)
}

test('Workers · 只有登录资源可匿名访问，受保护资源不缓存', async () => {
  for (const path of ['/', '/entry/entry-theme.m4a', '/assets/index-abc_12.js']) {
    assert.equal((await call(path)).status, 200)
  }
  for (const path of ['/api/world', '/api/author', '/assets/world-123.js', '/assets/Entry-123.js']) {
    assert.equal((await call(path)).status, 401)
    assert.equal((await call(path, login('1') + 'invalid')).status, 401)
  }
  assert.equal((await call('/assets/Entry-123.js', login('3'))).headers.get('Cache-Control'), 'private, no-store')
  assert.equal((await call('/api/author', login('3'))).status, 403)
  for (const id of ['1','2']) {
    assert.deepEqual(await (await call('/api/auth/session', login(id))).json(), { name: 'Tester', admin: true })
  }
})

test('Workers · Discord 使用本站 HTTPS 回调并检查 state', async () => {
  const start = await call('/api/auth/discord')
  assert.equal(start.status, 303)
  const url = new URL(start.headers.get('Location')!)
  assert.equal(url.origin, 'https://discord.com')
  assert.equal(url.searchParams.get('scope'), 'identify guilds')
  const callback = '/api/auth/discord/callback'
  assert.equal(url.searchParams.get('redirect_uri'), origin + callback)
  const cookie = start.headers.get('Set-Cookie')!
  assert.match(cookie, /HttpOnly; Secure; SameSite=Lax/)
  const state = url.searchParams.get('state')
  assert.ok(state)
  assert.equal((await call(callback + '?state=bad', cookie.split(';')[0])).headers.get('Location'), '/?login=expired')
  assert.equal((await call(callback + '?state=' + state, cookie.split(';')[0])).headers.get('Location'), '/?login=cancelled')
})
