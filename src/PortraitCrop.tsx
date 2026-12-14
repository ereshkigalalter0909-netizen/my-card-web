import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react'

export type Crop = { x: number; y: number; zoom: number }
export type PortraitSource = { source: Blob | string; crop?: Crop }
const center = { x: 0, y: 0, zoom: 1 }
const width = 364, height = 532
const clamp = (n: number, limit: number) => Math.min(limit, Math.max(-limit, n))

export function PortraitCrop({ draft, cancel, confirm }: {
  draft: PortraitSource
  cancel: () => void
  confirm: (jpeg: string, crop: Crop) => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const drag = useRef<{ id: number; x: number; y: number } | null>(null)
  const [image, setImage] = useState<HTMLImageElement>()
  const [error, setError] = useState('')
  const [crop, setCrop] = useState(draft.crop ?? center)

  useEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    const src = draft.source
    const url = typeof src === 'string' ? src : URL.createObjectURL(src)
    const picture = new Image()
    let active = true
    picture.src = url
    picture.decode().then(() => {
      if (!picture.naturalWidth || !picture.naturalHeight) throw Error()
      if (active) setImage(picture)
    }).catch(() => { if (active) setError('无法读取图片，请换一张试试。') })
    return () => {
      active = false
      modal.close()
      if (typeof src !== 'string') URL.revokeObjectURL(url)
    }
  }, [draft.source])

  // Preview and JPEG share the same 13:19 coordinates, regardless of viewport size.
  const scale = image ? Math.max(width / image.naturalWidth, height / image.naturalHeight) : 1
  const w = image ? image.naturalWidth * scale : width
  const h = image ? image.naturalHeight * scale : height
  function move(dx: number, dy: number, zoom?: number) {
    setCrop(prev => {
      const z = zoom ?? prev.zoom
      const x = clamp(prev.x * z / prev.zoom + dx, Math.max(0, (w*z - width)/2))
      const y = clamp(prev.y * z / prev.zoom + dy, Math.max(0, (h*z - height)/2))
      return { x, y, zoom: z }
    })
  }
  // Old 3:4 crops may have offsets outside the new frame.
  const left = (width - w*crop.zoom)/2 + clamp(crop.x, Math.max(0, (w*crop.zoom - width)/2))
  const top = (height - h*crop.zoom)/2 + clamp(crop.y, Math.max(0, (h*crop.zoom - height)/2))
  function apply() {
    if (!image) return
    try {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      const ctx = canvas.getContext('2d', { alpha: false })
      if (!ctx) throw Error()
      ctx.fillStyle = '#161318'
      ctx.fillRect(0, 0, width, height)
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(image, left, top, w*crop.zoom, h*crop.zoom)
      confirm(canvas.toDataURL('image/jpeg', .87), crop)
    } catch { setError('头像生成失败，请尝试较小的图片。') }
  }
  return createPortal(<dialog className="portrait-crop" ref={dialog} aria-label="调整主角头像" onCancel={cancel}>
    <header><h2>调整头像</h2><button type="button" aria-label="关闭调整" onClick={cancel}><X size={18}/></button></header>
    <p>拖动图片选择位置，滑动下方滑块调整大小。</p>
    <div className="crop-window" tabIndex={0} role="group" aria-label="头像取景框，可用方向键调整位置"
      onKeyDown={e => {
        const offset: Record<string, number[]> = { ArrowLeft: [-1,0], ArrowRight: [1,0], ArrowUp: [0,-1], ArrowDown: [0,1] }
        const step = offset[e.key]
        if (step) { e.preventDefault(); move(step[0]*6, step[1]*6) }
      }}
      onPointerDown={e => {
        if (!image || !e.isPrimary || e.button !== 0) return
        e.currentTarget.setPointerCapture(e.pointerId)
        drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
      }}
      onLostPointerCapture={e => { if (drag.current?.id === e.pointerId) drag.current = null }}
      onPointerMove={e => {
        const start = drag.current
        if (!start || start.id !== e.pointerId) return
        const ratio = width / e.currentTarget.getBoundingClientRect().width
        move((e.clientX-start.x)*ratio, (e.clientY-start.y)*ratio)
        start.x = e.clientX
        start.y = e.clientY
      }}>
      {image ? <img src={image.src} draggable={false} alt="头像预览" style={{
        width: w*crop.zoom/width*100+'%', height: h*crop.zoom/height*100+'%',
        left: left/width*100+'%', top: top/height*100+'%',
      }}/> : !error && '正在读取图片…'}
    </div>
    {error && <p role="alert">{error}</p>}
    <label><ZoomOut size={17}/><input aria-label="头像缩放" type="range" min="1" max="4" step=".01"
      value={crop.zoom} onChange={e => move(0, 0, e.target.valueAsNumber)}/><ZoomIn size={17}/>
      <output>{Math.round(crop.zoom*100)}%</output></label>
    <footer>
      <button type="button" onClick={() => setCrop(center)}><RotateCcw size={14}/>重置</button>
      <button type="button" onClick={cancel}>取消</button>
      <button type="button" className="primary" disabled={!image} onClick={apply}>确认使用</button>
    </footer>
  </dialog>, document.body)
}
