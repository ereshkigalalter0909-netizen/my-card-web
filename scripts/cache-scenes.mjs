import { existsSync } from 'node:fs'
import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'
import { sceneFiles, sceneUrl, cachedSceneUrl } from '../src/scene-files.ts'

// Vite copies a local cache if present. Clean checkouts hydrate only the build output.
await mkdir('dist/scenes/catbox', { recursive: true })
const scenes = Object.keys(sceneFiles)
async function cacheNext() {
  while (scenes.length) {
    const scene = scenes.shift()
    const file = 'dist' + cachedSceneUrl(scene)
    if (existsSync(file)) continue
    try {
      const res = await fetch(sceneUrl(scene), { signal: AbortSignal.timeout(12000), redirect: 'error' })
      if (!res.ok) throw new Error('HTTP ' + res.status)
      const source = Buffer.from(await res.arrayBuffer())
      const bytes = sceneFiles[scene].endsWith('.png')
        ? await sharp(source).webp({ quality: 90 }).toBuffer()
        : source
      if (bytes.toString('ascii',0,4) !== 'RIFF' || bytes.toString('ascii',8,12) !== 'WEBP') throw new Error('Invalid WebP')
      await writeFile(file,bytes)
      console.log('Cached scene', scene, bytes.length)
    } catch (error) {
      console.warn('Scene fallback unavailable', scene, error.message)
    }
  }
}
await cacheNext()
