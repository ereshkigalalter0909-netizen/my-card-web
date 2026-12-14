import { useEffect, useState } from 'react'
import { sceneUrl, validScene, type Environment } from './environment'

// Anchor each layer independently so its subject stays visible during a crossfade.
const focusX: Record<Environment, number> = {
  屋内: 76, 荒地: 13, 山林: 69, 闹市: 57, 雪地: 84, 洞窟: 39,
  墓穴: 78, 沙漠: 83, 宗门: 34, 酒馆: 30, 山村: 38, 海上: 85,
}

export function SceneBackdrop({ environment, pending }: { environment: unknown; pending: boolean }) {
  const scene = validScene(environment) ? environment : '屋内'
  const [layers,setLayers] = useState<Environment[]>([])
  useEffect(() => {
    if (pending) return
    let active = true
    const image = new Image()
    image.src = sceneUrl(scene)
    image.decode().then(() => {
      if (active) setLayers(old => old.at(-1) === scene ? old : [...old.slice(-1),scene])
    }).catch(() => {
      if (active) setLayers(old => old.length ? old : ['屋内'])
    })
    return () => { active = false }
  },[scene,pending])

  return <div className="scene-backdrop" aria-hidden="true" data-scene={layers.at(-1)}>
    {layers.map(key => <img key={key} src={sceneUrl(key)} alt="" decoding="async"
      style={{ objectPosition: `${focusX[key]}% 56%` }} draggable={false} />)}
  </div>
}
