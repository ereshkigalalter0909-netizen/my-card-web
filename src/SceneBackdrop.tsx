import { useEffect, useState } from 'react'
import { validScene } from './environment'
import { cachedSceneUrl, sceneUrl, type Environment } from './scene-files'

// Anchor each layer independently so its subject stays visible during a crossfade.
const focusX: Record<Environment, number> = {
  屋内: 76, 荒地: 13, 山林: 69, 闹市: 57, 雪地: 84, 洞窟: 39,
  墓穴: 78, 沙漠: 83, 宗门: 62, 酒馆: 30, 山村: 38, 海上: 85,
}

type Layer = { scene: Environment; src: string }

export function SceneBackdrop({ environment, pending }: { environment: unknown; pending: boolean }) {
  const scene = validScene(environment) ? environment : '屋内'
  const [layers,setLayers] = useState<Layer[]>([])
  useEffect(() => {
    if (pending) return
    let active = true
    const load = async (src: string) => {
      const image = new Image()
      image.referrerPolicy = 'no-referrer'
      image.src = src
      await image.decode()
      return src
    }
    // Only contact the image host when the local build copy fails.
    load(cachedSceneUrl(scene)).catch(() => active ? load(sceneUrl(scene)) : '').then(src => {
      if (active) setLayers(old => old.at(-1)?.scene === scene ? old : [...old.slice(-1),{ scene, src }])
    }).catch(() => {
      if (active) setLayers(old => old.length ? old : [{ scene:'屋内', src:cachedSceneUrl('屋内') }])
    })
    return () => { active = false }
  },[scene,pending])

  return <div className="scene-backdrop" aria-hidden="true" data-scene={layers.at(-1)?.scene}>
    {layers.map(({scene:key,src}) => <img key={key} src={src} alt="" decoding="async" referrerPolicy="no-referrer"
      style={{ objectPosition: `${focusX[key]}% ${key === '宗门' ? 32 : 56}%` }} draggable={false} />)}
  </div>
}
