import { usePortrait } from './usePortrait'
import { ImagePlus, UserRound } from 'lucide-react'
import './player-portrait.css'

export function PlayerPortrait({ opening, name }: { opening: number; name: string }) {
  const { portrait, feedback, input, choose, reset } = usePortrait('zhutian.portrait.v1.' + opening, 'player')
  return <div className="player-portrait">
    <button type="button" className="portrait-frame" id="btn-choose-player-portrait" aria-label={portrait ? '更换主角头像' : '设置主角头像'} onClick={choose}>
      {portrait ? <img src={portrait} alt={name + '的头像'} /> : <UserRound className="portrait-placeholder" size={26} strokeWidth={1} aria-hidden="true" />}
      <span className="portrait-change-label"><ImagePlus size={12} aria-hidden="true" />{portrait ? '更换' : '设置头像'}</span>
    </button>
    {input}
    {portrait && <button type="button" id="btn-reset-player-portrait" className="portrait-reset" onClick={reset}>恢复默认</button>}
    <small className="portrait-feedback" role="status">{feedback}</small>
  </div>
}
