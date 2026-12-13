import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { soundsEnabled } from './uiSounds'
import { setInkPlaying } from './entryMusic'
import { InkContext, type Change } from './useInkTransition'
import './ink-transition.css'

const style = new URLSearchParams(location.search).get('ink')
const water = style === 'water'
const matteUrl = water ? '/entry/water.mp4' : '/entry/ink.mp4?v=3'
const blackout = 4.7
const revealAt = 5
// Save about one second on the paper spread and spend it on the title.
const titleHoldMs = 1000
const tint = water ? '204, 222, 223' : '240, 229, 207'

// This stays mounted across both the authentication boundary and the game menu.
export function InkStage({ children }: { children: ReactNode }) {
  const [change, setChange] = useState<Change>()
  const transition = useCallback((next: Change) => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) next()
    else setChange(pending => pending ?? next)
  }, [])
  const finish = useCallback(() => setChange(undefined), [])
  return <InkContext.Provider value={transition}>
    {children}
    <InkCurtain change={change} finish={finish} />
  </InkContext.Provider>
}

function InkCurtain({ change, finish }: { change?: Change; finish: Change }) {
  const curtain = useRef<HTMLDialogElement>(null)
  const matte = useRef<HTMLVideoElement>(null)
  const prompt = useRef<HTMLButtonElement>(null)
  const skip = useRef<Change>(() => {})
  useLayoutEffect(() => {
    if (!change) return
    const dialog = curtain.current!
    const video = matte.current!
    const unlock = prompt.current!
    const apply = change
    let frame = 0
    let switched = false
    let stopped = false
    let resumeTimer: number | undefined
    function switchScene() {
      if (switched) return
      switched = true
      flushSync(apply)
      window.scrollTo(0, 0)
    }
    function complete() {
      if (stopped) return
      stopped = true
      switchScene()
      finish()
    }
    // Drive the paper tint and the cut with the actual media clock, even on slow devices.
    function tick() {
      if (stopped) return
      const t = video.currentTime
      if (video.readyState >= 2) {
        if (t >= blackout && video.playbackRate !== 1) video.playbackRate = 1
        video.style.opacity = String(Math.min(1, t * 6))
        // Establish the pool before the rebound, keeping text behind the wash.
        const wash = Math.min(1, t / (water ? .28 : .9))
        // Back the cut with pure black even if video compression lifts the blacks.
        dialog.style.backgroundColor = t < blackout
          ? 'rgba(' + tint + ', ' + wash * wash * (3 - 2 * wash) + ')'
          : t < revealAt ? '#000' : 'transparent'
        if (!water && t >= blackout && resumeTimer === undefined) {
          video.pause()
          dialog.style.backgroundColor = '#000'
          dialog.classList.add('show-ink-curtain-title')
          switchScene()
          resumeTimer = window.setTimeout(() => {
            void video.play().then(() => {
              if (!stopped && !fallback) frame = requestAnimationFrame(tick)
            }).catch(fade)
          }, titleHoldMs)
          return
        }
        if (t >= blackout + .08) switchScene()
      }
      frame = requestAnimationFrame(tick)
    }
    // Keep the cut hidden even if playback fails or is blocked by the browser.
    let fallback: Animation | undefined
    async function fade() {
      if (stopped || fallback) return
      clearTimeout(resumeTimer)
      cancelAnimationFrame(frame)
      video.pause()
      fallback = dialog.animate({ backgroundColor: '#000' }, { duration: 250, fill: 'forwards' })
      await fallback.finished.catch(() => {})
      if (stopped) return
      switchScene()
      fallback = dialog.animate({ opacity: [1, 0] }, { duration: 280, fill: 'forwards' })
      await fallback.finished.catch(() => {})
      complete()
    }
    skip.current = complete
    dialog.showModal()
    video.onended = complete
    video.onerror = fade
    let timeout: number
    function start(gesture: boolean) {
      unlock.hidden = true
      timeout = window.setTimeout(fade, (blackout + 5) * 1000)
      video.preservesPitch = true
      video.playbackRate = water ? 1 : 1.6
      void video.play().then(() => {
        if (!stopped && !fallback) frame = requestAnimationFrame(tick)
      }).catch(error => {
        if (stopped || fallback) return
        // Keep the original drop in sync with frame zero after an OAuth redirect.
        if (!gesture && error.name === 'NotAllowedError' && !video.muted) {
          clearTimeout(timeout)
          unlock.hidden = false
          unlock.focus()
        } else void fade()
      })
    }
    unlock.onclick = event => {
      event.stopPropagation()
      start(true)
    }
    setInkPlaying(true)
    video.muted = !soundsEnabled()
    start(false)
    return () => {
      stopped = true
      setInkPlaying(false)
      unlock.onclick = null
      unlock.hidden = true
      cancelAnimationFrame(frame)
      clearTimeout(timeout)
      clearTimeout(resumeTimer)
      dialog.classList.remove('show-ink-curtain-title')
      for (const animation of dialog.getAnimations()) animation.cancel()
      video.onended = video.onerror = null
      video.pause()
      dialog.close()
      video.currentTime = 0
      video.style.opacity = '0'
      dialog.style.backgroundColor = 'transparent'
    }
  }, [change, finish])

  return <dialog className="ink-curtain" ref={curtain} aria-label="水墨过场，点击或按 Esc 跳过"
    onClick={() => skip.current()} onCancel={e => { e.preventDefault(); skip.current() }}
    onKeyDown={e => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ')) skip.current() }}>
    <svg width="0" height="0" aria-hidden="true">
      <filter id="dry-brush" x="-30%" y="-30%" width="160%" height="160%" colorInterpolationFilters="sRGB">
        <feMorphology operator="dilate" radius="1.4" result="stroke" />
        <feTurbulence type="fractalNoise" baseFrequency=".38" numOctaves="3" result="edge" />
        <feDisplacementMap in="stroke" in2="edge" scale="6" xChannelSelector="R" yChannelSelector="G" result="ink" />
        <feTurbulence type="fractalNoise" baseFrequency=".027 .55" numOctaves="3" result="bristles" />
        <feColorMatrix in="bristles" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  8 0 0 0 -2.6" />
        <feComposite in="ink" operator="in" result="fringe" />
        <feMorphology in="SourceGraphic" operator="erode" radius="1.2" />
        <feComposite in2="fringe" operator="over" />
      </filter>
      <filter id="ink-density" colorInterpolationFilters="sRGB" x="0" y="0" width="100%" height="100%">
        <feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  -1 0 0 0 1"/>
      </filter>
    </svg>
    <video ref={matte} src={matteUrl} preload={matchMedia('(prefers-reduced-motion: reduce)').matches ? 'none' : 'auto'}
      playsInline disablePictureInPicture aria-hidden="true" />
    {!water && <span className="ink-curtain-title" aria-hidden="true"><span>诸</span><span>天</span></span>}
    <button ref={prompt} type="button" className="ink-unlock" hidden>轻触入画</button>
  </dialog>
}
