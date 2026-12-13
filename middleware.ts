import { next } from '@vercel/functions'
import { readSession } from './server/cloud-session.ts'

export const config = {
  runtime: 'nodejs',
  matcher: ['/assets/:path*', '/ornaments/:path*', '/portraits/:path*', '/scenes/:path*', '/transitions/:path*',
    '/dialogue-mist.svg', '/dialogue-scroll.png', '/icons.svg'],
}

export default function middleware(request: Request) {
  const path = new URL(request.url).pathname
  if (/^\/assets\/index-[\w-]+\.(js|css)$/.test(path)) return next()
  const token = request.headers.get('cookie')?.match(/(?:^|;\s*)__Host-zt_session=([^;]+)/)?.[1]
  if (token && readSession(token, process.env.DISCORD_CLIENT_SECRET?.trim())) return next()
  return new Response(null, { status: 401, headers: { 'Cache-Control': 'private, no-store' } })
}
