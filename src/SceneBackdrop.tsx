import { useEffect, useState } from 'react'
import { sceneFiles, validScene, type Environment } from './environment'

export function SceneBackdrop({ environment, pending }: { environment: unknown; pending: boolean }) {
  const scene = validScene(environment) ? environment : '屋内'
  const [layers,setLayers] = useState<Environment[]>([])
  useEffect(() => {
    if (pending) return
    let active = true
    const image = new Image()
    image.src = '/scenes/' + sceneFiles[scene]
    image.decode().then(() => {
      if (active) setLayers(old => old.at(-1) === scene ? old : [...old.slice(-1),scene])
    }).catch(() => {
      if (active) setLayers(old => old.length ? old : ['屋内'])
    })
    return () => { active = false }
  },[scene,pending])

  return <div className="scene-backdrop" aria-hidden="true" data-scene={layers.at(-1)}>
    {layers.map(key=><img key={key} src={'/scenes/' + sceneFiles[key]} alt="" decoding="async" draggable={false} />)}
  </div>
}
