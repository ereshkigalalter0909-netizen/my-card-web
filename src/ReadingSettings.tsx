import { useLayoutEffect, useRef, useState } from 'react'
import { Minus, Music2, Plus, RotateCcw } from 'lucide-react'
import type { useStoryMusic } from './useStoryMusic'
import { defaults, fonts, min, max, type Reading, type useReading } from './useReading'

export function ReadingSettings({ value, change, temporary, music }: ReturnType<typeof useReading> & { music: ReturnType<typeof useStoryMusic> }) {
  const sample = useRef<HTMLParagraphElement>(null)
  const [autoSize, setAutoSize] = useState(18)
  useLayoutEffect(() => {
    if (value.size !== null) return
    const measure = () => setAutoSize(Math.round(parseFloat(getComputedStyle(sample.current!).fontSize)))
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [value.size])
  const size = value.size ?? autoSize
  const resize = (size: number) => change({ ...value, size })
  return <section className="reading-settings" aria-label="阅读设置">
    <div className="reading-heading">
      <label htmlFor="story-size">正文字号　<output>{value.size === null && '自动 · '}{size} px</output></label>
      <button type="button" onClick={() => change(defaults)}><RotateCcw size={14}/>恢复默认</button>
    </div>
    <div className="reading-slider">
      <button type="button" aria-label="缩小字号" disabled={size <= min} onClick={() => resize(size - 1)}><Minus size={16}/></button>
      <input id="story-size" type="range" min={min} max={max} value={size} onChange={e => resize(e.target.valueAsNumber)} />
      <button type="button" aria-label="放大字号" disabled={size >= max} onClick={() => resize(size + 1)}><Plus size={16}/></button>
    </div>
    <h3>正文字体</h3>
    <div className="reading-fonts">
      {(Object.keys(fonts) as Reading['font'][]).map(font =>
        <button type="button" key={font} style={{ fontFamily: fonts[font] }} aria-pressed={font === value.font}
          onClick={() => change({ ...value, font })}>{font}</button>)}
    </div>
    <div className="reading-sample">
      <small>正文预览</small>
      <p ref={sample}>夜雨初歇，山间云雾渐散。月姬提灯回首，轻声道：「过了这座桥，便是星罗城了。」</p>
    </div>
    <small role="status">{temporary ? '浏览器无法保存偏好，本次阅读仍可使用。' : '仅调整主聊天正文，自动保存在当前浏览器。'}</small>
    <div className="reading-heading story-music">
      <div>
        <h3>剧情配乐</h3>
        <small role="status">{music.label} · {music.status}</small>
      </div>
      <button type="button" aria-label="随正文自动播放配乐" aria-pressed={music.enabled} onClick={music.toggle}>
        <Music2 size={15}/>{music.enabled ? '自动播放' : '已关闭'}
      </button>
    </div>
  </section>
}
