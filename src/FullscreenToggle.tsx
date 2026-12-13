import { useEffect, useState, useSyncExternalStore } from 'react'
import { Maximize, Minimize } from 'lucide-react'

function subscribe(onChange: () => void) {
  document.addEventListener('fullscreenchange', onChange)
  return () => document.removeEventListener('fullscreenchange', onChange)
}

export function FullscreenToggle() {
  const active = useSyncExternalStore(subscribe, () => Boolean(document.fullscreenElement))
  const [message, setMessage] = useState('')
  const Icon = active ? Minimize : Maximize
  const label = active ? '退出全屏' : '进入全屏'

  useEffect(() => {
    if (!active) return
    function onEscape(event: KeyboardEvent) {
      if (event.key !== 'Escape' || event.defaultPrevented || event.isComposing || event.repeat) return
      if (document.fullscreenElement !== document.documentElement || document.querySelector('dialog[open]')) return
      // Some embedded browsers forward Esc to the page instead of leaving fullscreen.
      void document.exitFullscreen().catch(() => {
        if (document.fullscreenElement) setMessage('请点击全屏按钮退出。')
      })
    }
    document.addEventListener('keydown', onEscape)
    return () => document.removeEventListener('keydown', onEscape)
  }, [active])

  useEffect(() => {
    if (!message) return
    const timer = window.setTimeout(() => setMessage(''), 3500)
    return () => window.clearTimeout(timer)
  }, [message])

  async function toggle() {
    setMessage('')
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      setMessage(active ? '请按 Esc 退出全屏。' : '当前窗口无法进入全屏，请在独立浏览器中打开。')
    }
  }

  return <>
    <button id="btn-toggle-fullscreen" type="button" className="fullscreen-toggle"
      aria-label={label} title={active ? '退出全屏（Esc）' : label} onClick={toggle}>
      <Icon size={18} aria-hidden="true" />
    </button>
    {message && <div className="toast-container" role="status"><div className="toast">{message}</div></div>}
  </>
}
