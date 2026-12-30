import { next } from '@vercel/functions'
import { readSession } from './server/cloud-session.ts'

export const config = {
  runtime: 'nodejs',
  matcher: ['/assets/:path*', '/ornaments/:path*', '/portraits/:path*', '/scenes/:path*', '/transitions/:path*',
    '/dialogue-mist.svg', '/dialogue-scroll.png', '/icons.svg'],
}

export default function middleware(request: Request) {
  const path = new URL(request.url).pathname
  if (/^\/assets\/index-[\w-]+\.(js|css)$/.test(path)) {
    return next({ headers: { 'Cache-Control': 'public, max-age=31536000, immutable' } })
  }
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-zt_session=([^;]+)/)?.[1]
  const session = token && readSession(token, process.env.DISCORD_CLIENT_SECRET?.trim())
  if (session) {
    const atlasTile = /^\/ornaments\/atlas-v3\/[0-5]-[0-7]\.webp$/.test(path) ||
      /^\/ornaments\/atlas-(?:spirit|demon|immortal)\/tiles\/[0-9]-(?:[0-9]|1[0-5])\.webp$/.test(path)
    if (atlasTile || /^\/assets\/scene-[\w-]+\.webp$/.test(path)) {
      const ttl = Math.max(0, Math.floor((session.expires - Date.now()) / 1000))
      return next({ headers: { 'Cache-Control': `private, max-age=${ttl}, immutable`, Vary: 'Cookie' } })
    }
    // Revalidate gated assets against the current session before reusing them.
    return next({ headers: { 'Cache-Control': 'private, no-cache' } })
  }
  return new Response(null, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
}
