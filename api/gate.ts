import type { IncomingMessage, ServerResponse } from 'node:http'
import { discordGate } from '../server/discord.ts'
import { cloudWorld } from '../server/cloud-world.ts'

const world = cloudWorld()
const production = process.env.VERCEL_PROJECT_PRODUCTION_URL
const gate = discordGate({
  ...process.env, VERCEL: '1',
  DISCORD_REDIRECT_URI: process.env.DISCORD_REDIRECT_URI ||
    (production ? 'https://' + production + '/api/auth/discord/callback' : undefined),
}, new Set(), fetch, async (req, res, url, author) => {
  if (process.env.BLOB_READ_WRITE_TOKEN) return world(req, res, url, author)
  if (url.pathname === '/api/world') return res.writeHead(204).end()
  res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify({ error: '请先为此项目配置私有世界书存储。' }))
})

export default async function handler(req: IncomingMessage, res: ServerResponse) {
  const url = new URL(req.url ?? '/', 'https://localhost')
  if (url.pathname === '/api/gate' && url.searchParams.has('route')) {
    url.pathname = '/api/' + url.searchParams.get('route')!.replace(/\/$/, '')
    url.searchParams.delete('route')
    req.url = url.pathname + url.search
  }
  try {
    await gate(req, res, () => res.writeHead(404).end())
  } catch {
    if (!res.headersSent) res.writeHead(503, { 'Cache-Control': 'no-store' })
    res.end()
  }
}
