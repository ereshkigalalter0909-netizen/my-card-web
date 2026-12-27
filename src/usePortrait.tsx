import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortraitSelection } from './linkedPortraits'

const selection = createPortraitSelection()
export const switchPortrait = selection.next

export function useLinkedPortrait(name: string) {
  return useSyncExternalStore(selection.subscribe, () => selection.current(name))
}

const maxFileBytes = 15 * 1024 * 1024
const supportedImages = ['image/jpeg', 'image/png', 'image/webp']

export function readPortrait(key: string) {
  try {
    const portrait = localStorage.getItem(key)
    return portrait?.startsWith('data:image/jpeg;base64,') ? portrait : null
  } catch {
    return null
  }
}

async function prepareScene(file: File) {
  const url = URL.createObjectURL(file)
  try {
    const source = new Image()
    source.src = url
    await source.decode()
    if (!source.naturalWidth || !source.naturalHeight) throw Error('Empty image')
    const canvas = document.createElement('canvas')
    const scale = Math.min(1, 960 / Math.max(source.naturalWidth, source.naturalHeight))
    canvas.width = Math.max(1, Math.round(source.naturalWidth * scale))
    canvas.height = Math.max(1, Math.round(source.naturalHeight * scale))
    const context = canvas.getContext('2d', { alpha: false })
    if (!context) throw Error('Image canvas unavailable')
    const cover = Math.max(canvas.width / source.naturalWidth, canvas.height / source.naturalHeight)
    const width = source.naturalWidth * cover
    const height = source.naturalHeight * cover
    context.fillStyle = '#161318'
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.drawImage(source, (canvas.width - width) / 2, (canvas.height - height) / 2, width, height)
    return canvas.toDataURL('image/jpeg', .87)
  } finally {
    URL.revokeObjectURL(url)
  }
}

export function usePortrait(storageKey: string, target: 'scene' | ((file: File) => void)) {
  const kind = target === 'scene' ? 'scene' : 'player'
  const noun = kind === 'scene' ? '立绘' : '头像'
  const [portrait, setPortrait] = useState(() => readPortrait(storageKey))
  const [feedback, setFeedback] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const request = useRef(0)

  useEffect(() => () => { request.current += 1 }, [])
  useEffect(() => {
    if (!feedback || kind !== 'scene') return
    const timer = window.setTimeout(() => setFeedback(''), 3000)
    return () => window.clearTimeout(timer)
  }, [feedback, kind])

  async function select(file: File) {
    const current = ++request.current
    if (!supportedImages.includes(file.type) || file.size > maxFileBytes) {
      setFeedback('请选择 15 MB 以内的 JPG、PNG 或 WebP 图片。')
      return
    }
    if (target !== 'scene') {
      setFeedback('')
      target(file)
      return
    }
    let image: string
    try {
      image = await prepareScene(file)
    } catch {
      if (current === request.current) setFeedback('无法读取这张图片，请换一张试试。')
      return
    }
    if (current !== request.current) return
    save(image)
  }

  function save(image: string) {
    setPortrait(image)
    try {
      localStorage.setItem(storageKey, image)
      setFeedback(noun + '已保存到此浏览器。')
      return true
    } catch {
      setFeedback('已更换' + noun + '，浏览器未能保存。')
      return false
    }
  }

  function reset() {
    request.current += 1
    try {
      localStorage.removeItem(storageKey)
      setPortrait(null)
      setFeedback('已恢复默认' + noun + '。')
    } catch {
      setFeedback('浏览器未能清除已保存的' + noun + '。')
    }
  }

  const input = <input id={'input-' + kind + '-portrait'} ref={fileInput} type="file" accept={supportedImages.join(',')} hidden onChange={event => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (file) void select(file)
  }} />
  return { portrait, feedback, input, choose: () => fileInput.current?.click(), reset, save, setFeedback }
}
