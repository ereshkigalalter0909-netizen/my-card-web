import { useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { soundsEnabled, toggleSounds } from './uiSounds'

export function SoundToggle() {
  const [enabled, setEnabled] = useState(soundsEnabled)
  const Icon = enabled ? Volume2 : VolumeX
  return <button id="btn-toggle-ui-sound" type="button" className="sound-toggle"
    aria-label="界面音效" aria-pressed={enabled} title={enabled ? '关闭界面音效' : '开启界面音效'}
    onClick={() => setEnabled(toggleSounds())}>
    <Icon size={18} aria-hidden="true" />
  </button>
}
