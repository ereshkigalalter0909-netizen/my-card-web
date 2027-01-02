import { linkedPortraits, portraitOrigin } from './linkedPortraits.ts'

// Public image-host URLs only. Never persist authenticated world assets or player uploads here.
const bucket = 'zhutian-portraits-v1'
const lifetime = 90 * 24 * 60 * 60 * 1000
const pending = new Map<string, Promise<Blob | undefined>>()
// Skip repeat background reads when reopening the codex. Visible images always check storage.
const warmed = new Set<string>()

async function download(url: string, priority: RequestPriority) {
  const response = await fetch(url, {
    credentials: 'omit', referrerPolicy: 'no-referrer', priority, signal: AbortSignal.timeout(18000),
  })
  if (!response.ok) return
  const blob = await response.blob()
  if (blob.size < 32 || !blob.type.startsWith('image/')) return
  // A CDN can return 200 for an empty or broken file. Do not keep it for three months.
  const image = new Image()
  image.src = URL.createObjectURL(blob)
  try {
    await image.decode()
    return blob
  } finally {
    URL.revokeObjectURL(image.src)
  }
}

async function resolvePortrait(url: string, origin: string, priority: RequestPriority) {
  let cache: Cache | undefined
  let old: Response | undefined
  try {
    cache = await caches.open(bucket)
    old = await cache.match(url)
    if (old && Date.now() - Number(old.headers.get('x-saved-at')) < lifetime) return await old.blob()
  } catch {
    // Storage can be disabled, full or unavailable in private browsing.
  }
  for (const source of [url, origin]) {
    const blob = await download(source, priority).catch(() => undefined)
    if (!blob) continue
    if (cache) {
      const response = new Response(blob, { headers: { 'x-saved-at': String(Date.now()) } })
      await cache.put(url, response).catch(() => undefined)
    }
    return blob
  }
  return old?.blob().catch(() => undefined)
}

// Thumbnails, full views and speculative loads share the same request, not a permanent bitmap.
export function loadPortrait(url: string, priority: RequestPriority = 'auto') {
  const origin = portraitOrigin(url)
  if (!origin) return Promise.resolve(undefined)
  let task = pending.get(url)
  if (!task) {
    task = resolvePortrait(url, origin, priority).finally(() => pending.delete(url))
    pending.set(url, task)
  }
  return task
}

export function preloadPortraits(urls: (string | undefined)[]) {
  const device = navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }
  if (device.connection?.saveData || /2g/.test(device.connection?.effectiveType ?? '')) return
  const queue = new Set(urls)
  async function worker() {
    for (const url of queue) {
      queue.delete(url)
      if (!url || warmed.has(url)) continue
      // Site portraits need the current session and must stay out of the public cache.
      // The older 月姬 host also requires native image loading (no CORS).
      if (url.startsWith('/portraits/') || url === linkedPortraits.get('月姬')) {
        const image = new Image()
        image.referrerPolicy = 'no-referrer'
        image.fetchPriority = 'low'
        image.src = url
        await image.decode().then(() => warmed.add(url), () => undefined)
      } else if (await loadPortrait(url, 'low')) warmed.add(url)
    }
  }
  void worker()
  void worker()
  return () => queue.clear()
}
