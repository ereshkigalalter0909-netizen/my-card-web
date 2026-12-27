import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Images } from 'lucide-react'
import { portraitOptions, portraitOrigin } from './linkedPortraits'
import { switchPortrait, useLinkedPortrait } from './usePortrait'
import { loadPortrait } from './portraitCache'

type Props = { src: string; alt: string; className?: string; lazy?: boolean; fallback: ReactNode }

export function PortraitSwitch({ name }: { name: string }) {
  const src = useLinkedPortrait(name)
  const options = portraitOptions(name)
  if (!src || options.length < 2) return null
  const position = (options.indexOf(src) + 1) + '/' + options.length
  return <button type="button" className="portrait-switch" title="切换立绘"
    aria-label={name + ' · 切换立绘，当前 ' + position} onClick={() => switchPortrait(name)}>
    <Images size={15} aria-hidden="true" />{position}
  </button>
}

export function PortraitImage(props: Props) {
  return <ImageSource key={props.src} {...props} />
}

function ImageSource({ src, alt, className, lazy, fallback }: Props) {
  const ref = useRef<HTMLImageElement>(null)
  const [url, setUrl] = useState(() => portraitOrigin(src) ? undefined : src)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    if (!portraitOrigin(src)) return
    let disposed = false
    let local: string | undefined
    let observer: IntersectionObserver | undefined
    async function show() {
      observer?.disconnect()
      const blob = await loadPortrait(src, lazy ? 'auto' : 'high')
      if (disposed) return
      if (blob) local = URL.createObjectURL(blob)
      // A cross-origin host may allow direct <img> access but disallow fetch.
      setUrl(local ?? src)
    }
    if (lazy && ref.current && typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) void show()
      }, { rootMargin: '200px' })
      observer.observe(ref.current)
    } else void show()
    return () => {
      disposed = true
      observer?.disconnect()
      if (local) URL.revokeObjectURL(local)
    }
  }, [src, lazy])
  if (failed) return fallback
  return <img ref={ref} src={url} className={className} alt={url ? alt : ''} decoding="async"
    loading={lazy ? 'lazy' : 'eager'} referrerPolicy="no-referrer" onError={() => setFailed(true)} />
}
