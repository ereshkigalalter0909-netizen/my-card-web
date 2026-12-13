import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { test } from 'node:test'
import { discordGate } from '../server/discord.ts'

const first = '1380075940285124724'
const second = '1134557553011998840'

for (const scenario of ['first', 'second', 'both', 'neither', 'cancelled', 'expired', 'outage', 'config']) {
  test('Discord login · ' + scenario, async t => {
    const calls: string[] = []
    const discord: typeof fetch = async (url, options) => {
      calls.push(String(url))
      if (String(url).endsWith('/oauth2/token')) {
        assert.ok(options?.body instanceof URLSearchParams)
        assert.equal(options.body.get('code'), 'sample')
        return Response.json({ access_token: 'sample' })
      }
      assert.equal(new Headers(options?.headers).get('Authorization'), 'Bearer sample')
      if (String(url).includes('/guilds')) {
        if (scenario === 'outage') return new Response(null, { status: 503 })
        const ids = scenario === 'first' ? [first] : scenario === 'second' ? [second] :
          scenario === 'both' ? [first, second] : ['1134557553011998841']
        return Response.json(ids.map(id => ({ id })))
      }
      return Response.json({ username: 'testPlayer' })
    }
    const server = createServer()
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
    t.after(() => { server.close() })
    const address = server.address()
    assert.ok(address && typeof address !== 'string')
    const base = 'http://127.0.0.1:' + address.port
    const gate = discordGate({
      DISCORD_CLIENT_ID: '123', DISCORD_CLIENT_SECRET: scenario === 'config' ? '' : 'example',
      DISCORD_REDIRECT_URI: base + '/api/auth/discord/callback',
    }, new Set(['/assets/login.js']), discord)
    server.on('request', (req, res) => gate(req, res, () => res.end('game')))
    const get = (path: string, cookie = '') =>
      fetch(base + path, { headers: { cookie }, redirect: 'manual' })
    assert.equal((await get('/assets/login.js')).status, 200)
    assert.equal((await get('/assets/game.js')).status, 401)
    const login = await get('/api/auth/discord')
    const location = login.headers.get('location')!
    if (scenario === 'config') {
      assert.equal(location, '/?login=config')
      return
    }
    const authorize = new URL(location)
    assert.equal(authorize.origin, 'https://discord.com')
    assert.equal(authorize.searchParams.get('scope'), 'identify guilds')
    const cookie = login.headers.get('set-cookie')!.split(';')[0]
    const state = scenario === 'expired' ? 'wrong' : authorize.searchParams.get('state')
    const param = scenario === 'cancelled' ? 'error=access_denied' : 'code=sample'
    const result = await get('/api/auth/discord/callback?state=' + state + '&' + param, cookie)
    const redirect = result.headers.get('location')
    if (scenario === 'cancelled' || scenario === 'expired') {
      assert.equal(redirect, '/?login=' + scenario)
      assert.equal(calls.length, 0)
    } else if (scenario === 'neither' || scenario === 'outage') {
      assert.equal(redirect, scenario === 'neither' ? '/?login=member' : '/?login=failed')
      assert.equal(calls.length, 2)
    } else {
      assert.equal(redirect, '/')
      const session = result.headers.getSetCookie().find(item => item.startsWith('zt_session='))!
      assert.match(session, /HttpOnly; SameSite=Lax/)
      const auth = session.split(';')[0]
      assert.deepEqual(await (await get('/api/auth/session', auth)).json(), { name: 'testPlayer' })
      assert.equal((await get('/assets/game.js', auth)).status, 200)
      const logout = await fetch(base + '/api/auth/logout', {
        method: 'POST', redirect: 'manual', headers: { cookie: auth, origin: base },
      })
      assert.equal(logout.status, 303)
      assert.equal((await get('/assets/game.js', auth)).status, 401)
    }
  })
}
