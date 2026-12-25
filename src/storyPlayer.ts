export type Playback = '载入中' | '播放中' | '轻触页面播放' | '曲目不可用'

function fade(audio: HTMLAudioElement, target: number, duration: number) {
  const start = performance.now()
  const from = audio.volume
  let frame = requestAnimationFrame(step)
  function step(now: number) {
    const x = Math.max(0, Math.min(1, (now - start) / duration))
    audio.volume = from + (target - from) * x * x * (3 - 2 * x)
    if (x < 1) frame = requestAnimationFrame(step)
  }
  return () => cancelAnimationFrame(frame)
}

// One session per playlist. Discard late media events and play() promises when
// a floor is rolled back, a dispatch closes, or the player returns to the menu.
export function playPlaylist(tracks: readonly string[], report: (s: Playback) => void) {
  const available = new Set(tracks.filter(Boolean))
  if (!available.size) return
  let current: HTMLAudioElement | undefined
  let blocked = false
  let cancelFade = () => {}
  function failed(audio: HTMLAudioElement) {
    if (current !== audio) return
    available.delete(audio.getAttribute('src')!)
    next()
  }
  function play() {
    const audio = current
    if (!audio || document.hidden || !audio.paused) return
    blocked = false
    audio.volume = .02
    void audio.play().catch(error => {
      if (current !== audio || error.name === 'AbortError') return
      if (error.name === 'NotAllowedError') {
        blocked = true
        report('轻触页面播放')
      } else failed(audio)
    })
  }
  function next(previous?: string) {
    cancelFade()
    current?.pause()
    current = undefined
    if (!available.size) return report('曲目不可用')
    const choices = [...available].filter(src => available.size === 1 || src !== previous)
    const src = choices[Math.floor(Math.random() * choices.length)]
    const audio = new Audio()
    current = audio
    blocked = false
    audio.onplaying = () => {
      if (current !== audio || audio.paused) return
      report('播放中')
      cancelFade()
      cancelFade = fade(audio, .48, 900)
    }
    audio.onerror = () => failed(audio)
    audio.onended = () => {
      if (current !== audio) return
      report('载入中')
      next(src)
    }
    audio.src = src
    play()
  }
  function unlock() { if (blocked) play() }
  function visibility() {
    if (document.hidden) current?.pause()
    else play()
  }
  document.addEventListener('pointerup', unlock, true)
  document.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', visibility)
  // Leave time for the menu to fade or for an incoming war report to open.
  report('载入中')
  const timer = window.setTimeout(() => next(), 400)
  return () => {
    window.clearTimeout(timer)
    document.removeEventListener('pointerup', unlock, true)
    document.removeEventListener('keydown', unlock, true)
    document.removeEventListener('visibilitychange', visibility)
    cancelFade()
    const audio = current
    current = undefined
    if (!audio) return
    const release = () => {
      cancelFade()
      audio.pause()
      audio.removeAttribute('src')
      audio.load()
    }
    if (audio.paused || document.hidden || audio.readyState < 3) release()
    else {
      cancelFade = fade(audio, 0, 350)
      window.setTimeout(release, 360)
    }
  }
}
