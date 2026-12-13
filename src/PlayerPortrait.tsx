import { usePortrait } from './usePortrait'
import { useState } from 'react'
import Dexie from 'dexie'
import { PortraitCrop, type Crop, type PortraitSource } from './PortraitCrop'
import { ImagePlus, UserRound } from 'lucide-react'
import './player-portrait.css'

// Original images belong to this browser, outside the portable chat backup.
const cache = new Dexie('ZhutianPortraitCache')
cache.version(1).stores({ originals: 'key' })
const originals = cache.table<PortraitSource & { key: string; preview: string }, string>('originals')

export function PlayerPortrait({ opening, name }: { opening: number; name: string }) {
  const key = 'zhutian.portrait.v1.' + opening
  const [draft, setDraft] = useState<PortraitSource>()
  const [reading, setReading] = useState(false)
  const { portrait, feedback, input, choose, reset, save, setFeedback } = usePortrait(key, file => {
    setDraft({ source: file.slice(0, file.size, file.type) })
  })
  async function adjust() {
    if (!portrait) return
    setReading(true)
    const cached = await originals.get(key).catch(() => undefined)
    setDraft(cached?.preview === portrait ? cached : { source: portrait })
    setReading(false)
  }
  function confirm(preview: string, crop: Crop) {
    if (!draft) return
    setDraft(undefined)
    if (save(preview)) {
      void originals.put({ key, preview, crop, source: draft.source }).catch(() => {
        setFeedback('头像已保存，原图未能缓存。')
      })
    }
  }
  return <div className="player-portrait">
    <button type="button" className="portrait-frame" id="btn-choose-player-portrait" aria-label={portrait ? '更换主角头像' : '设置主角头像'} disabled={reading} onClick={choose}>
      {portrait ? <img src={portrait} alt={name + '的头像'} /> : <UserRound className="portrait-placeholder" size={26} strokeWidth={1} aria-hidden="true" />}
      <span className="portrait-change-label"><ImagePlus size={12} aria-hidden="true" />{portrait ? '更换' : '设置头像'}</span>
    </button>
    {input}
    {draft && <PortraitCrop draft={draft} cancel={() => setDraft(undefined)} confirm={confirm}/>}
    {portrait && <>
      <button type="button" disabled={reading} className="portrait-reset" onClick={adjust}>调整位置</button>
      <button type="button" disabled={reading} id="btn-reset-player-portrait" className="portrait-reset" onClick={() => {
        reset()
        void originals.delete(key).catch(() => setFeedback('未能清除本地原图。'))
      }}>恢复默认</button>
    </>}
    <small className="portrait-feedback" role="status">{feedback}</small>
  </div>
}
