import { sceneFiles } from './scene-files'

// Share in-flight requests without keeping all twelve decoded bitmaps in memory.
const loading = new Map<string, { image: HTMLImageElement; ready: Promise<void> }>()
export function loadScene(url: string, priority: 'high' | 'low' = 'high') {
  const pending = loading.get(url)
  if (pending) {
    if (priority === 'high') pending.image.fetchPriority = priority
    return pending.ready
  }
  const image = new Image()
  image.fetchPriority = priority
  image.decoding = 'async'
  image.src = url
  const ready = image.decode().finally(() => loading.delete(url))
  loading.set(url, { image, ready })
  return ready
}

// Keep the URLs identical to the CSS backgrounds, including version queries.
const panelArt: Record<string, string[]> = {
  codex: ['codex-mortal.webp', 'codex-sect.webp', 'codex-immortal.webp', 'codex-demon.webp',
    'codex-female.png', 'codex-male.png', 'codex-shadows.webp', 'codex-beast.webp'],
  daofa: ['daofa-crane.png', 'daofa-swordsman.png'],
  xumi: ['xumi-gourd.png', 'xumi-twin-swords.png'],
  atlas: ['atlas-realms.webp?v=2', 'atlas-detail.webp?v=4'],
  lingshou: ['gu-cicada.png', 'lingshou-guardian.png', 'lingshou-jiang-long.png?v=2'],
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
    ornament('chapter-brocade.webp'),
    ornament('topbar-nacre-cloudwork.webp'),
    ornament('cangxuan-jian.webp'),
    '/portraits/scene-preview.jpg',
  ]
  if (matchMedia('(min-width: 1100px) and (min-height: 650px)').matches) {
    queue.push(...['status-rail-nacre-reference.jpg', 'system-rail-nacre-reference.jpg',
      'system-rail-nacre-continuation.webp'].map(ornament))
  }
  const constrained = (device.deviceMemory ?? 8) <= 2 || device.connection?.effectiveType === '3g'
  const scenes = constrained ? [sceneFiles.屋内] : Object.values(sceneFiles)
  if (!constrained) {
    queue.push(...Object.values(panelArt).flat().map(ornament))
  }
  let stopped = false
  let scheduled = false
  function schedule() {
    if (stopped || scheduled || document.hidden || (!queue.length && !scenes.length)) return
    scheduled = true
    const run = async () => {
      if (!stopped && !document.hidden) {
        const scene = scenes.shift()
        await Promise.all([
          scene && loadScene(scene, 'low').catch(() => undefined),
          ...queue.splice(0, scene ? 1 : 2).map(url => warm(url)),
        ])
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
