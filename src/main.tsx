import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { DiscordLogin } from './DiscordLogin'
import { InkStage } from './InkTransition'
import { installUiSounds } from './uiSounds'

const root = document.getElementById('root')!
installUiSounds(root)
createRoot(root).render(
  <StrictMode>
    <InkStage><DiscordLogin /></InkStage>
  </StrictMode>,
)
