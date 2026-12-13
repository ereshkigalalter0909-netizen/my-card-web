import { randomBytes } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { readFileSync } from 'node:fs'
import { worldApi } from './world.ts'
import { readSession, signSession } from './cloud-session.ts'

const guildIds = new Set(['1380075940285124724', '1134557553011998840'])
const api = 'https://discord.com/api/v10'
const callback = '/api/auth/discord/callback'
const sessionSeconds = 8 * 60 * 60
const nonce = () => randomBytes(32).toString('hex')

type Config = { DISCORD_CLIENT_ID?: string; DISCORD_CLIENT_SECRET?: string; DISCORD_REDIRECT_URI?: string; DISCORD_ADMIN_IDS?: string; VERCEL?: string }
type Session = { name: string; expires: number; admin: boolean }
type Chunk = { file: string; css?: string[]; imports?: string[] }

// Only the login page's static imports are public. Game code and card data are lazy chunks.
export function loginAssets() {
  const manifest: Record<string, Chunk> = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'))
  const paths = new Set<string>()
  function collect(key: string) {
    const chunk = manifest[key]
    if (paths.has('/' + chunk.file)) return
    paths.add('/' + chunk.file)
    chunk.css?.forEach(file => paths.add('/' + file))
    chunk.imports?.forEach(collect)
  }
  collect('index.html')
  return paths
}

function cookie(req: IncomingMessage, name: string) {
  const prefix = name + '='
  return req.headers.cookie?.split(';').map(part => part.trim())
    .find(part => part.startsWith(prefix))?.slice(prefix.length) ?? ''
}

export function discordGate(config: Config, assets: Set<string> | 'dev', request = fetch, world = worldApi()) {
  const admins = new Set(config.DISCORD_ADMIN_IDS?.split(/[,，\s]+/).filter(s => /^\d{17,20}$/.test(s)))
  const clientId = config.DISCORD_CLIENT_ID?.trim()
  const secret = config.DISCORD_CLIENT_SECRET?.trim()
  const uri = config.DISCORD_REDIRECT_URI?.trim() ?? ''
  const target = URL.canParse(uri) ? new URL(uri) : null
  const secure = target?.protocol === 'https:'
  const cloud = config.VERCEL === '1'
  const configured = !!(clientId && secret && target && target.href === target.origin + callback &&
    (secure || (target.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(target.hostname))))
  const sessions = new Map<string, Session>()
  const stateKey = secure ? '__Host-zt_state' : 'zt_state'
  const sessionKey = secure ? '__Host-zt_session' : 'zt_session'
  const setCookie = (key: string, value: string, age: number) =>
    key + '=' + value + '; HttpOnly; SameSite=Lax; Path=/; Max-Age=' + age + (secure ? '; Secure' : '')

  return async function gate(req: IncomingMessage, res: ServerResponse, next: () => void) {
    const url = new URL(req.url ?? '/', 'http://localhost')
    const path = url.pathname
    const id = cookie(req, sessionKey)
    const identity = cloud && configured && secure ? readSession(id, secret) : undefined
    const session = identity ? { ...identity, admin: !!identity.id && admins.has(identity.id) } : sessions.get(id)
    const active = session && session.expires > Date.now()
    const redirect = (location: string) => res.writeHead(303, { Location: location }).end()
    const fail = (reason: string) => redirect('/?login=' + reason)

    if (/^\/api\/(author|world)(\/|$)/.test(path)) {
      res.setHeader('Cache-Control', 'private, no-store')
      if (!active) return res.writeHead(401).end()
      if (path.startsWith('/api/author') && !session.admin) return res.writeHead(403).end()
      if (req.method !== 'GET' && (req.method !== 'POST' || !session.admin || req.headers.origin !== target?.origin ||
        req.headers.host !== target?.host)) return res.writeHead(403).end()
      return world(req, res, url, session.admin ? session.name : null)
    }
    if (!path.startsWith('/api/auth/')) {
      if (['/', '/index.html', '/favicon.svg'].includes(path) ||
          /^\/(entry|fonts|audio\/ui)\/[\w.-]+$/.test(path) ||
          (assets === 'dev' ? !/^\/src\/(card\/|sillytavern\/|App\.|Entry\.|OpeningPage\.|SavePicker\.)/.test(path) : assets.has(path))) {
        return next()
      }
      res.setHeader('Cache-Control', 'private, no-store')
      if (!active) return res.writeHead(401).end()
      return next()
    }

    res.setHeader('Cache-Control', 'no-store')
    res.setHeader('Referrer-Policy', 'no-referrer')
    if (path === '/api/auth/logout' && req.method === 'POST') {
      if (!configured || req.headers.origin !== target?.origin) return res.writeHead(403).end()
      sessions.delete(id)
      res.setHeader('Set-Cookie', setCookie(sessionKey, '', 0))
      return redirect('/')
    }
    if (req.method !== 'GET') return res.writeHead(405).end()
    if (path === '/api/auth/session') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      return res.end(JSON.stringify({ name: active ? session.name : null, admin: active && session.admin || undefined }))
    }
    if (!configured || !clientId || !secret || req.headers.host !== target?.host) return fail('config')
    if (path === '/api/auth/discord') {
      const state = nonce()
      res.setHeader('Set-Cookie', setCookie(stateKey, state, 300))
      const query = new URLSearchParams({ client_id: clientId, response_type: 'code',
        redirect_uri: uri, scope: 'identify guilds', state })
      return redirect('https://discord.com/oauth2/authorize?' + query)
    }
    if (path !== callback) return res.writeHead(404).end()
    const state = cookie(req, stateKey)
    const clearState = setCookie(stateKey, '', 0)
    res.setHeader('Set-Cookie', clearState)
    if (!state || url.searchParams.get('state') !== state) return fail('expired')
    if (url.searchParams.get('error') === 'access_denied') return fail('cancelled')
    const code = url.searchParams.get('code')
    if (!code) return fail('failed')

    try {
      const signal = AbortSignal.timeout(20000)
      const token = await request(api + '/oauth2/token', {
        method: 'POST', signal, redirect: 'error',
        body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: uri,
          client_id: clientId, client_secret: secret }),
      })
      if (!token.ok) return fail('failed')
      const { access_token } = await token.json() as { access_token?: string }
      if (!access_token || typeof access_token !== 'string') return fail('failed')
      const get = async (route: string) => {
        const response = await request(api + route, {
          headers: { Authorization: 'Bearer ' + access_token }, signal, redirect: 'error',
        })
        if (!response.ok) throw new Error('Discord unavailable')
        return response.json()
      }
      const guilds = await get('/users/@me/guilds?limit=200')
      if (!Array.isArray(guilds)) return fail('failed')
      if (!guilds.some(guild => guildIds.has(guild.id))) return fail('member')
      const profile = await get('/users/@me') as { username: string; id?: string }
      if (typeof profile.username !== 'string' || !profile.username) return fail('failed')
      const expires = Date.now() + sessionSeconds * 1000
      const key = cloud ? signSession({ name: profile.username, id: profile.id, expires }, secret) : nonce()
      if (!cloud) {
        sessions.delete(id)
        sessions.set(key, { name: profile.username, admin: !!profile.id && admins.has(profile.id), expires })
        setTimeout(() => sessions.delete(key), sessionSeconds * 1000).unref()
      }
      res.setHeader('Set-Cookie', [clearState, setCookie(sessionKey, key, sessionSeconds)])
      return redirect('/')
    } catch {
      return fail('failed')
    }
  }
}
