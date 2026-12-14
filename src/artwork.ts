import { cachedSceneUrl } from './scene-files'

// Keep the URLs identical to the CSS backgrounds, including version queries.
const panelArt: Record<string, string[]> = {
  daofa: ['daofa-crane.png', 'daofa-swordsman.png'],
  xumi: ['xumi-gourd.png', 'xumi-twin-swords.png'],
  gu: ['gu-cicada.png'],
  lingshou: ['lingshou-guardian.png', 'lingshou-jiang-long.png?v=2'],
  hongchen: ['hongchen-silhouette.png'],
  profile: ['system-immortals.png'],
  alchemy: ['bronze-furnace.svg'],
}

const ornament = (name: string) => '/ornaments/' + name
const images = new Map<string, HTMLImageElement>()

async function warm(url: string, urgent = false) {
  const existing = images.get(url)
  if (existing) {
    if (urgent) existing.fetchPriority = 'high'
    return
  }
  const image = new Image()
  images.set(url, image)
  image.decoding = 'async'
  image.referrerPolicy = 'no-referrer'
  image.fetchPriority = urgent ? 'high' : 'low'
  image.src = url
  try {
    await image.decode()
  } catch {
    // Leave the normal CSS/img load path available after a transient failure.
    images.delete(url)
  }
}

export function panelIntent(key: string) {
  const prepare = () => {
    for (const name of panelArt[key] ?? []) void warm(ornament(name), true)
  }
  return { onPointerEnter: prepare, onFocus: prepare, onPointerDown: prepare }
}

// Entry mounts only after Discord authentication. Never delay navigation on art.
export function startArtworkWarmup() {
  const device = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string }
    deviceMemory?: number
  }
  if (device.connection?.saveData || /2g/.test(device.connection?.effectiveType ?? '')) return
  const queue = [
    cachedSceneUrl('屋内'),
    ornament('chapter-brocade.webp'),
    ornament('topbar-nacre-cloudwork.webp'),
    ornament('cangxuan-jian.webp'),
    '/portraits/scene-preview.jpg',
  ]
  if (matchMedia('(min-width: 1100px) and (min-height: 650px)').matches) {
    queue.push(...['status-rail-nacre-reference.jpg', 'system-rail-nacre-reference.jpg',
      'system-rail-nacre-continuation.webp'].map(ornament))
  }
  if ((device.deviceMemory ?? 8) > 2 && device.connection?.effectiveType !== '3g') {
    queue.push(...Object.values(panelArt).flat().map(ornament))
  }
  let stopped = false
  let scheduled = false
  function schedule() {
    if (stopped || scheduled || document.hidden || !queue.length) return
    scheduled = true
    const run = async () => {
      if (!stopped && !document.hidden) {
        await Promise.all(queue.splice(0, 2).map(url => warm(url)))
      }
      scheduled = false
      schedule()
    }
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 800 })
    else window.setTimeout(run, 100)
  }
  document.addEventListener('visibilitychange', schedule)
  schedule()
  return () => {
    stopped = true
    document.removeEventListener('visibilitychange', schedule)
  }
}
