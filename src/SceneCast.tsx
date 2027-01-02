import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Camera, ChevronLeft, ChevronRight, Footprints, MapPin, Minus, RotateCcw, UserRound, X } from 'lucide-react'
import { characterName } from './sillytavern/character-panels'
import type { ZhutianGameState } from './gameState'
import { CloudThunderFrame } from './ImperialMotifs'
import { readPortrait, useLinkedPortrait, usePortrait, usePortraitAffinities } from './usePortrait'
import { isLinkedPortrait, linkedPortraits, portraitOptions, scenePortraitName } from './linkedPortraits'
import { PortraitImage, PortraitSwitch } from './PortraitImage'
import { npcPortrait } from './npcPortraits'
import { preloadPortraits } from './portraitCache'
import { usePublishedPortraits } from './sillytavern/published'
import './scene-cast.css'

type Props = {
  companions: string[]
  busy: boolean
  onCompanion: (name: string) => void
  people: ZhutianGameState['在场人物']
  opening: number
  onInspect: (index: number) => void
  onDismissPanel: () => void
}

const portraitKey = (opening: number, name: string) => `zhutian.scene-portrait.v1.${opening}.${name}`

function CastImage({ name, src, thumbnail = false }: { name: string; src?: string | null; thumbnail?: boolean }) {
  const initial = name.trim()[0]
  const fallback = thumbnail ? initial : <span className="ink-title">{initial}</span>
  if (!src) return fallback
  // Anchor off-centre artwork by source so player replacements keep their own framing.
  const face = src === linkedPortraits.get('杨婵') ? 'linked-face face-right'
    : isLinkedPortrait(src) ? 'linked-face' : undefined
  return <PortraitImage className={thumbnail ? face : undefined} src={src} alt={thumbnail ? '' : name + '的立绘'}
    lazy={thumbnail} fallback={fallback} />
}

type PortraitProps = { name: string; opening: number; variant?: string; fallback?: string }

export function CharacterPortrait(props: PortraitProps) {
  // The scene already refreshes portraits. Detail views only subscribe.
  const portraits = usePublishedPortraits(false)
  return <PortraitFace {...props} portraits={portraits} />
}

// The atlas renders this directly using save overrides and the bundled image links.
export function PortraitFace({ name, opening, variant, portraits, fallback }: PortraitProps & { portraits?: ReadonlyMap<string, string> }) {
  const [saved] = useState(() => readPortrait(portraitKey(opening, name)) ?? (variant && readPortrait(portraitKey(opening, variant))))
  const primary = scenePortraitName(name)
  const artName = variant && !portraitOptions(primary).length ? scenePortraitName(variant) : primary
  const linked = useLinkedPortrait(artName)
  const override = saved ?? portraits?.get(name.trim()) ?? portraits?.get(primary) ?? (variant && portraits?.get(variant))
  return <>
    <CastImage name={name} src={override ?? linked ?? fallback} />
    {portraits && !override && <PortraitSwitch name={artName} />}
  </>
}

function CastFace({ name, storageKey, selectedImage, published, npc }: {
  name: string; storageKey: string; selectedImage?: string | null; published?: string; npc?: string
}) {
  const [saved] = useState(() => selectedImage === undefined ? readPortrait(storageKey) : null)
  const linked = useLinkedPortrait(scenePortraitName(name))
  const src = selectedImage ?? saved ?? published ?? linked ?? npc
  return <CastImage name={name} src={src} thumbnail />
}

export function SceneCast(props: Props) {
  const { opening } = props
  const people = useMemo(() => {
    // Keep original rows for inspection. Prefer the canonical name when both appear.
    const roster = new Map<string, Props['people'][number]>()
    for (const person of props.people) {
      const key = scenePortraitName(person.姓名)
      if (!roster.has(key) || person.姓名 === key) roster.set(key, person)
    }
    return [...roster.values()]
  }, [props.people])
  const portraits = usePublishedPortraits()
  const affinities = usePortraitAffinities()
  const art = useMemo(() => people.map(person => {
    const key = scenePortraitName(person.姓名)
    const published = portraits.get(person.姓名.trim()) ?? portraits.get(key)
    const options = portraitOptions(key, affinities.get(key))
    const npc = published || options.length ? undefined : npcPortrait(person, opening)
    return { published, options, npc }
  }), [people, opening, portraits, affinities])
  useEffect(() => preloadPortraits(art.flatMap(({ published, options, npc }, i) => {
    if (published || readPortrait(portraitKey(opening, people[i].姓名))) return []
    return npc ? [npc] : options
  })), [art, opening, people])
  const [name, select] = useState('')
  const dock = useCastWindow()
  const selected = people.findIndex(person => person.姓名 === name)
  const preferred = useMemo(() => art.findIndex(({ published, options }, i) =>
    published || options.length || readPortrait(portraitKey(opening, people[i].姓名))), [art, opening, people])
  const index = selected >= 0 ? selected : Math.max(0, preferred)
  const person = people[index]
  if (person) return <CastSheet key={person.姓名} {...props} people={people} art={art} index={index}
    select={select} dock={dock} onInspect={i => props.onInspect(props.people.indexOf(people[i]))} />
  return <CastPanel>
    <div className="cast-roster"><CastHeading count={0} /></div>
    <div className="cast-profile">
      <CloudThunderFrame />
      <div className="cast-art cast-empty">
        <UserRound aria-hidden="true" strokeWidth={1} />
        <span>暂无在场人物</span>
      </div>
    </div>
  </CastPanel>
}

function CastPanel({ children }: { children: ReactNode }) {
  return <aside id="mobile-cast" className="scene-cast" aria-label="在场人物">
    <div className="cast-sheet">{children}</div>
  </aside>
}

function CastHeading({ count }: { count: number }) {
  return <h3><MapPin size={15} />在场人物<span>{String(count).padStart(2, '0')}</span></h3>
}

function CastSheet({ people, opening, index, select, onInspect, art, companions, busy, onCompanion, dock, onDismissPanel }: Props & {
  dock: ReturnType<typeof useCastWindow>
  index: number; select: (name: string) => void
  art: { published?: string; options: string[]; npc?: string }[]
}) {
  const person = people[index]
  const following = companions.includes(characterName(person.姓名))
  const { portrait, input, choose, reset, feedback } = usePortrait(portraitKey(opening, person.姓名), 'scene')
  const artName = scenePortraitName(person.姓名)
  const linked = useLinkedPortrait(artName)
  const override = portrait ?? art[index].published
  const image = override ?? linked ?? art[index].npc
  const illustrated = useMemo(() => people.filter(({ 姓名 }, i) => {
    if (i === index) return override || linked || art[i].npc
    return art[i].published || art[i].options.length || art[i].npc || readPortrait(portraitKey(opening, 姓名))
  }), [people, index, override, linked, art, opening])
  const current = Math.max(0, illustrated.indexOf(person))
  const shown = illustrated[current]
  const shownArt = art[people.indexOf(shown)]
  const count = illustrated.length
  function cycle(direction: number) {
    select(illustrated[(current + direction + count) % count].姓名)
  }
  const panel = <CastPanel>
    <div className="cast-roster">
      <div className="cast-heading">
        <CastHeading count={people.length} />
        {shown && <button className="cast-window-toggle" type="button" onClick={() => {
          dock.change(dock.mode === 'open' ? 'closed' : 'open')
          onDismissPanel()
        }}>{dock.mode === 'open' ? '关闭立绘窗' : '打开立绘窗'}</button>}
      </div>
      <div className="cast-faces">
        {people.map(({ 姓名 }, i) => <button key={姓名} type="button" title={姓名} aria-label={姓名}
          aria-pressed={i === index} onClick={() => i === index ? onInspect(index) : select(姓名)}>
          <CastFace name={姓名} storageKey={portraitKey(opening, 姓名)} selectedImage={i === index ? image : undefined}
            published={art[i].published} npc={art[i].npc} />
        </button>)}
      </div>
    </div>
    <div className="cast-profile">
      <CloudThunderFrame />
      <div className="cast-art">
        <CastImage key={person.姓名} name={person.姓名} src={image} />
        <button type="button" className="cast-companion" disabled={busy} aria-pressed={following}
          aria-label={person.姓名 + (following ? ' · 取消随行' : ' · 设为随行')}
          title={following ? '取消随行' : '随行后每轮读取角色设定，跨界保留'} onClick={() => onCompanion(person.姓名)}>
          <Footprints size={14} />{following ? '已随行' : '设为随行'}
        </button>
        <div className="cast-tools">
          {!override && <PortraitSwitch name={artName} />}
          {portrait && <button type="button" title="恢复默认立绘" aria-label="恢复默认立绘" onClick={reset}><RotateCcw size={15} /></button>}
          <button type="button" title="更换立绘" aria-label="更换立绘" onClick={choose}><Camera size={16} /></button>
          {input}
        </div>
        {feedback && <small role="status">{feedback}</small>}
      </div>
      <button className="cast-caption" type="button" onClick={() => onInspect(index)} title="查看人物详情">
        <span className="ink-title">{person.姓名}</span>
        <span>{person.境界} · {person.当前状态}</span>
        <ChevronRight size={18} />
      </button>
    </div>
  </CastPanel>
  return <>
    {panel}
    {shown && dock.mode !== 'closed' && <div className="cast-window">
      {dock.mode === 'collapsed' ?
        <button className="cast-tab" type="button" aria-label="展开在场立绘" onClick={() => dock.change('open')}>
          <ChevronLeft size={15} />立绘
        </button> :
        <section className="cast-float" aria-label="在场立绘">
          <div className="cast-drag" title="按住透视，拖动移位" ref={dock.attach} {...dock.drag}>
            <CastFace key={shown.姓名} name={shown.姓名} storageKey={portraitKey(opening, shown.姓名)}
              selectedImage={shown === person ? image : undefined} published={shownArt.published}
              npc={shownArt.npc} />
          </div>
          <button type="button" aria-label="收起在场立绘" onClick={() => dock.change('collapsed')}><Minus size={17} /></button>
          <button type="button" aria-label="关闭在场立绘" onClick={() => dock.change('closed')}><X size={16} /></button>
          <div className="cast-float-caption">
            {count > 1 && <button type="button" aria-label="上一位在场角色" onClick={() => cycle(-1)}><ChevronLeft size={16} /></button>}
            <button type="button" className="cast-float-name" aria-label={'查看' + shown.姓名 + '的详情'}
              onClick={() => onInspect(people.indexOf(shown))}>{shown.姓名}</button>
            {count > 1 && <button type="button" aria-label="下一位在场角色" onClick={() => cycle(1)}><ChevronRight size={16} /></button>}
          </div>
        </section>}
    </div>}
  </>
}

const windowKey = 'zhutian.mobile-cast.v1'
type WindowMode = 'open' | 'collapsed' | 'closed'

function placeWindow(card: HTMLElement, { x, y }: { x: number; y: number }) {
  card.style.left = x + '%'
  card.style.top = y + '%'
  card.style.transform = `translate(-${x}%, -${y}%)`
}

function useCastWindow() {
  const [mode, setMode] = useState<WindowMode>(() => {
    try {
      const saved = localStorage.getItem(windowKey)
      if (saved === 'collapsed' || saved === 'closed') return saved
    } catch { /* Storage may be disabled. */ }
    return 'open'
  })
  function change(next: WindowMode) {
    setMode(next)
    try { localStorage.setItem(windowKey, next) } catch { /* Keep the session preference. */ }
  }
  // Percentages of the available travel keep the window inside the story on rotation or keyboard resize.
  const position = useRef({ x: 100, y: 0 })
  const start = useRef({ left: 0, top: 0, width: 1, height: 1 })
  const attach = useCallback((surface: HTMLDivElement | null) => {
    if (!surface) return
    placeWindow(surface.parentElement!, position.current)
    // Stop a fast drag from suppressing the next tap as a scroll interruption.
    const cancelScroll = (event: TouchEvent) => event.preventDefault()
    surface.addEventListener('touchstart', cancelScroll, { passive: false })
    return () => surface.removeEventListener('touchstart', cancelScroll)
  }, [])
  const drag: React.HTMLAttributes<HTMLDivElement> = {
    onPointerDown(e) {
      if (!e.isPrimary || e.button !== 0) return
      const { x, y } = position.current
      const card = e.currentTarget.parentElement!
      const area = card.parentElement!
      const width = Math.max(1, area.clientWidth - card.offsetWidth)
      const height = Math.max(1, area.clientHeight - card.offsetHeight)
      start.current = { left: e.clientX - width * x / 100, top: e.clientY - height * y / 100, width, height }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerMove(e) {
      if (!e.isPrimary || !e.currentTarget.hasPointerCapture(e.pointerId)) return
      const { left, top, width, height } = start.current
      const clamp = (v: number) => Math.max(0, Math.min(100, v * 100))
      position.current = { x: clamp((e.clientX - left) / width), y: clamp((e.clientY - top) / height) }
      placeWindow(e.currentTarget.parentElement!, position.current)
    },
  }
  return { mode, change, attach, drag }
}
