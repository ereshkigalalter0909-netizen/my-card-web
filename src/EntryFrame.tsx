import { SoundToggle } from './SoundToggle'
import { FullscreenToggle } from './FullscreenToggle'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Music2, Pause, Play } from 'lucide-react'
import { useEntryMusic } from './entryMusic'
import { CangxuanBrandSeal } from './ImperialMotifs'
import './entry.css'

const reducedMotionQuery = '(prefers-reduced-motion: reduce)'
const musicLabels = {
  off: '开启背景音乐', loading: '音乐加载中', playing: '关闭背景音乐',
  blocked: '点击播放背景音乐', error: '音乐加载失败，点击重试',
}

export function EntryFrame({ entered = false, children }: { entered?: boolean; children: ReactNode }) {
  const [playing, setPlaying] = useState(false)
  const [videoUsable, setVideoUsable] = useState(true)
  const [autoplay] = useState(() => !window.matchMedia(reducedMotionQuery).matches)
  const video = useRef<HTMLVideoElement>(null)
  const music = useEntryMusic()

  useEffect(() => {
    const preference = window.matchMedia(reducedMotionQuery)
    const pauseForPreference = (event: MediaQueryListEvent) => {
      if (event.matches) video.current?.pause()
    }
    preference.addEventListener('change', pauseForPreference)
    return () => preference.removeEventListener('change', pauseForPreference)
  }, [])

  return <main className={entered ? "entry-page choosing" : "entry-page"} aria-labelledby={entered ? "opening-title" : "entry-title"}>
    <div className="entry-backdrop" aria-hidden="true">
      {videoUsable && <video
        ref={video}
        src="/entry/entry-background.mp4"
        autoPlay={autoplay}
        muted
        loop
        playsInline
        preload={autoplay ? 'auto' : 'none'}
        poster="/entry/entry-poster.webp"
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => setVideoUsable(false)}
      />}
    </div>
    {entered ? children : <section className="entry-content">
      <div className="entry-heading">
        <CangxuanBrandSeal text="诸天" />
        <h1 id="entry-title">诸天<span> · </span>苍玄界</h1>
      </div>
      {children}
    </section>}
    <div className="entry-controls">
      <button id="btn-toggle-entry-music" type="button" className="sound-toggle"
        aria-label="背景音乐" aria-pressed={music.status === 'playing'} aria-busy={music.status === 'loading'}
        data-status={music.status} title={musicLabels[music.status]}
        onClick={music.toggle}>
        <Music2 size={18} aria-hidden="true" />
        {(music.status === 'blocked' || music.status === 'error') && <span className="music-hint" role="status">
          {music.status === 'blocked' ? '点击播放音乐' : '重试播放音乐'}
        </span>}
      </button>
      <SoundToggle />
      <FullscreenToggle />
      {videoUsable && <button id="btn-toggle-entry-video" className="entry-motion" type="button" onClick={() => {
        const element = video.current
        if (!element) return
        if (element.paused) void element.play().catch(() => setPlaying(false))
        else element.pause()
      }}>
        {playing ? <Pause size={15} aria-hidden="true" /> : <Play size={15} aria-hidden="true" />}
        {playing ? '暂停背景' : '播放背景'}
      </button>}
    </div>
  </main>
}
