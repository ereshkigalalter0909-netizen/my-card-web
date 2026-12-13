import type { D1Database } from '@cloudflare/workers-types'
import { readSession, signSession } from '../server/cloud-session.ts'
import { discordProfile } from '../server/discord-profile.ts'
import { world, worldError } from './world.ts'

type Env = {
  ASSETS: { fetch(request: Request): Promise<Response> }
  DB: D1Database
  DISCORD_CLIENT_ID?: string
  DISCORD_CLIENT_SECRET?: string
  DISCORD_ADMIN_IDS?: string
}

const callback = '/api/auth/discord/callback'
const ttl = 8 * 60 * 60
const sessionKey = '__Host-zt_session'
const stateKey = '__Host-zt_state'
const privacy = { 'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer' }
const empty = (status: number) => new Response(null, { status, headers: privacy })
const setCookie = (name: string, value: string, age: number) =>
  name + '=' + value + '; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=' + age

function redirect(location: string, ...cookies: string[]) {
  const headers = new Headers({ ...privacy, Location: location })
  for (const cookie of cookies) headers.append('Set-Cookie', cookie)
  return new Response(null, { status: 303, headers })
}

export default {
  async fetch(request: Request, env: Env) {
    const url = new URL(request.url)
    const path = url.pathname
    const publicFile = ['/', '/index.html', '/favicon.svg'].includes(path) ||
      /^\/(entry|fonts|audio\/ui)\/[\w.-]+$/.test(path) ||
      /^\/assets\/index-[\w-]+\.(js|css)$/.test(path)
    if (publicFile) return env.ASSETS.fetch(request)

    const cookie = (name: string) => request.headers.get('Cookie')?.split(';')
      .map(s => s.trim()).find(s => s.startsWith(name + '='))?.slice(name.length + 1) ?? ''
    const secret = env.DISCORD_CLIENT_SECRET?.trim()
    const clientId = env.DISCORD_CLIENT_ID?.trim()
    const session = readSession(cookie(sessionKey), secret)
    const admin = !!session?.id && !!env.DISCORD_ADMIN_IDS?.split(/[,，\s]+/).includes(session.id)

    if (/^\/api\/(author|world)(\/|$)/.test(path)) {
      if (!session) return empty(401)
      if (path.startsWith('/api/author') && !admin) return empty(403)
      try { return await world(request, env.DB, admin ? session.name : undefined) }
      catch (cause) { return worldError(cause) }
    }
    if (!path.startsWith('/api/auth/')) {
      if (!session) return empty(401)
      const asset = await env.ASSETS.fetch(request)
      const result = new Response(asset.body, asset)
      result.headers.set('Cache-Control', privacy['Cache-Control'])
      return result
    }
    if (path === '/api/auth/logout' && request.method === 'POST') {
      if (request.headers.get('Origin') !== url.origin) return empty(403)
      return redirect('/', setCookie(sessionKey, '', 0), setCookie(stateKey, '', 0))
    }
    if (request.method !== 'GET') return empty(405)
    if (path === '/api/auth/session') {
      return Response.json({ name: session?.name ?? null, admin: admin || undefined }, { headers: privacy })
    }
    if (!secret || !clientId || url.protocol !== 'https:') return redirect('/?login=config')
    const uri = url.origin + callback
    if (path === '/api/auth/discord') {
      const state = crypto.randomUUID()
      const query = new URLSearchParams({ client_id: clientId, response_type: 'code',
        redirect_uri: uri, scope: 'identify guilds', state })
      return redirect('https://discord.com/oauth2/authorize?' + query, setCookie(stateKey, state, 300))
    }
    if (path !== callback) return empty(404)
    const state = cookie(stateKey)
    const clear = setCookie(stateKey, '', 0)
    const fail = (reason: string) => redirect('/?login=' + reason, clear)
    if (!state || url.searchParams.get('state') !== state) return fail('expired')
    const code = url.searchParams.get('code')
    if (!code || url.searchParams.has('error')) return fail('cancelled')
    try {
      const profile = await discordProfile(fetch, clientId, secret, uri, code)
      if (!profile) return fail('member')
      const token = signSession({ name: profile.username, id: profile.id, expires: Date.now() + ttl * 1000 }, secret)
      return redirect('/', clear, setCookie(sessionKey, token, ttl))
    } catch { return fail('failed') }
  },
}
