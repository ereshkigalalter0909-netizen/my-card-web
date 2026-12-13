import { useCallback, useEffect, useState } from 'react'

const preference = 'zhutian.entry-music'
const theme = '/entry/entry-theme.m4a'
const position = 'zhutian.entry-music-time:' + theme
let track: HTMLAudioElement | undefined
let inMenu = false
let ink = false
let fade = 0

function musicEnabled() {
  try {
    return localStorage.getItem(preference) !== 'off'
  } catch { return true }
}

let enabled = musicEnabled()

// Keep a single playhead when DiscordLogin hands the menu over to Entry.
function adjustVolume() {
  cancelAnimationFrame(fade)
  const audio = track
  if (!audio) return
  const target = inMenu && enabled ? (ink ? .13 : .72) : 0
  if (audio.paused) {
    audio.volume = 0
    return
  }
  const initial = audio.volume
  const start = performance.now()
  const duration = target > initial ? 1400 : 380
  const step = (now: number) => {
    const x = Math.max(0, Math.min(1, (now - start) / duration))
    audio.volume = initial + (target - initial) * x * x * (3 - 2*x)
    if (x < 1) fade = requestAnimationFrame(step)
    else if (!target) audio.pause()
  }
  fade = requestAnimationFrame(step)
}

export function setInkPlaying(playing: boolean) {
  ink = playing
  adjustVolume()
}

export function useEntryMusic() {
  const [status, setStatus] = useState<'off' | 'loading' | 'playing' | 'blocked' | 'error'>(() =>
    !enabled ? 'off' : track && !track.paused && track.readyState >= 3 ? 'playing' : 'loading')

  const play = useCallback(() => {
    const audio = track
    if (!audio || !enabled || document.hidden || !inMenu) return
    if (audio.error) audio.load()
    if (!audio.paused) {
      adjustVolume()
      return
    }
    if (!audio.src) {
      audio.loop = true
      audio.src = theme
      // Restore the phrase after a round trip through Discord.
      try {
        const time = Number(sessionStorage.getItem(position))
        if (time > 0 && Number.isFinite(time)) audio.currentTime = time
      } catch { /* Storage may be unavailable. */ }
    }
    // Request audible playback immediately, including inside a user gesture.
    cancelAnimationFrame(fade)
    audio.muted = false
    audio.volume = .06
    void audio.play().catch(error => {
      if (!enabled || !inMenu || !audio.paused || error.name === 'AbortError') return
      setStatus(error.name === 'NotAllowedError' ? 'blocked' : 'error')
    })
  }, [])

  useEffect(() => {
    inMenu = true
    const audio = track ??= new Audio()
    function playing() {
      if (enabled && !audio.paused) setStatus('playing')
      adjustVolume()
    }
    function paused() {
      if (enabled && audio.paused && !audio.error) setStatus('blocked')
    }
    function failed() {
      if (enabled) setStatus('error')
    }
    function unlock(event: Event) {
      if (event.target instanceof Element && event.target.closest('#btn-toggle-entry-music')) return
      if (audio.paused && !audio.error) play()
    }
    function visibility() {
      if (document.hidden) audio.pause()
      else play()
    }
    function savePosition() {
      try { sessionStorage.setItem(position, String(audio.currentTime)) } catch { /* Session only. */ }
    }
    audio.addEventListener('playing', playing)
    audio.addEventListener('pause', paused)
    audio.addEventListener('error', failed)
    play()
    document.addEventListener('pointerup', unlock, true)
    document.addEventListener('click', unlock, true)
    document.addEventListener('keydown', unlock, true)
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('pagehide', savePosition)
    return () => {
      inMenu = false
      adjustVolume()
      audio.removeEventListener('playing', playing)
      audio.removeEventListener('pause', paused)
      audio.removeEventListener('error', failed)
      document.removeEventListener('pointerup', unlock, true)
      document.removeEventListener('click', unlock, true)
      document.removeEventListener('keydown', unlock, true)
      document.removeEventListener('visibilitychange', visibility)
      window.removeEventListener('pagehide', savePosition)
    }
  }, [play])

  function toggle() {
    enabled = status !== 'playing' && status !== 'loading'
    if (enabled) {
      setStatus('loading')
      play()
    }
    else {
      setStatus('off')
      adjustVolume()
    }
    try { localStorage.setItem(preference, enabled ? 'on' : 'off') } catch { /* Session only. */ }
  }
  return { status, toggle }
}
