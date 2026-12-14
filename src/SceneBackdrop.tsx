import { useEffect, useState } from 'react'
import { validScene } from './environment'
import { sceneFallback, sceneUrl, type Environment } from './scene-files'

// Anchor each layer independently so its subject stays visible during a crossfade.
const focusX: Record<Environment, number> = {
  屋内: 76, 荒地: 13, 山林: 69, 闹市: 57, 雪地: 84, 洞窟: 39,
  墓穴: 78, 沙漠: 83, 宗门: 34, 酒馆: 30, 山村: 38, 海上: 85,
}

type Layer = { scene: Environment; src: string }

export function SceneBackdrop({ environment, pending }: { environment: unknown; pending: boolean }) {
  const scene = validScene(environment) ? environment : '屋内'
  const [layers,setLayers] = useState<Layer[]>([])
  useEffect(() => {
    if (pending) return
    let active = true
    let timer: number
    const load = async (src: string) => {
      const image = new Image()
      image.referrerPolicy = 'no-referrer'
      image.src = src
      await image.decode()
      return src
    }
    // A slow CDN should not blank the scene. The first successful decode wins.
    const remote = load(sceneUrl(scene))
    const backup = new Promise<void>(resolve => {
      timer = window.setTimeout(resolve, 1500)
      remote.catch(() => resolve())
    }).then(() => active ? load(sceneFallback(scene)) : '')
    Promise.any([remote, backup]).then(src => {
      if (active) setLayers(old => old.at(-1)?.scene === scene ? old : [...old.slice(-1),{ scene, src }])
    }).catch(() => {
      if (active) setLayers(old => old.length ? old : [{ scene:'屋内', src:sceneFallback('屋内') }])
    }).finally(() => window.clearTimeout(timer))
    return () => { active = false; window.clearTimeout(timer) }
  },[scene,pending])

  return <div className="scene-backdrop" aria-hidden="true" data-scene={layers.at(-1)?.scene}>
    {layers.map(({scene:key,src}) => <img key={key} src={src} alt="" decoding="async" referrerPolicy="no-referrer"
      style={{ objectPosition: `${focusX[key]}% 56%` }} draggable={false} />)}
  </div>
}
