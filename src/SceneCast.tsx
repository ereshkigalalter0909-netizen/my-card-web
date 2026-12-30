import { useEffect, useMemo, useState } from 'react'
import { Camera, ChevronRight, Footprints, MapPin, RotateCcw, UserRound } from 'lucide-react'
import { characterName } from './sillytavern/character-panels'
import type { ZhutianGameState } from './gameState'
import { CloudThunderFrame } from './ImperialMotifs'
import { readPortrait, useLinkedPortrait, usePortrait, usePortraitAffinities } from './usePortrait'
import { isLinkedPortrait, portraitOptions, scenePortraitName } from './linkedPortraits'
import { PortraitImage, PortraitSwitch } from './PortraitImage'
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
}

const portraitKey = (opening: number, name: string) => `zhutian.scene-portrait.v1.${opening}.${name}`
const preview = '/portraits/scene-preview.jpg'

function CastImage({ name, src, thumbnail = false }: { name: string; src?: string | null; thumbnail?: boolean }) {
  const initial = name.trim()[0]
  const fallback = thumbnail ? initial : <span className="ink-title">{initial}</span>
  if (!src) return fallback
  const face = src === preview ? 'preview-face' : isLinkedPortrait(src) ? 'linked-face' : undefined
  return <PortraitImage className={thumbnail ? face : undefined} src={src} alt={thumbnail ? '' : name + '的立绘'}
    lazy={thumbnail} fallback={fallback} />
}

type PortraitProps = { name: string; opening: number; variant?: string }

export function CharacterPortrait(props: PortraitProps) {
  // The scene already refreshes portraits. Detail views only subscribe.
  const portraits = usePublishedPortraits(false)
  return <PortraitFace {...props} portraits={portraits} />
}

// The atlas renders this directly using save overrides and the bundled image links.
export function PortraitFace({ name, opening, variant, portraits }: PortraitProps & { portraits?: ReadonlyMap<string, string> }) {
  const [saved] = useState(() => readPortrait(portraitKey(opening, name)) ?? (variant && readPortrait(portraitKey(opening, variant))))
  const primary = scenePortraitName(name)
  const artName = variant && !portraitOptions(primary).length ? scenePortraitName(variant) : primary
  const linked = useLinkedPortrait(artName)
  const override = saved ?? portraits?.get(name.trim()) ?? (variant && portraits?.get(variant))
  return <>
    <CastImage name={name} src={override ?? linked} />
    {portraits && !override && <PortraitSwitch name={artName} />}
  </>
}

function CastFace({ name, storageKey, selectedImage, published, first }: {
  name: string; storageKey: string; selectedImage?: string | null; published?: string; first: boolean
}) {
  const [saved] = useState(() => selectedImage === undefined ? readPortrait(storageKey) : null)
  const linked = useLinkedPortrait(scenePortraitName(name))
  const src = selectedImage ?? saved ?? published ?? linked ?? (first ? preview : undefined)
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
  useEffect(() => preloadPortraits(people.flatMap(({ 姓名 }) => {
    if (portraits.has(姓名.trim()) || readPortrait(portraitKey(opening, 姓名))) return []
    const key = scenePortraitName(姓名)
    return portraitOptions(key, affinities.get(key))
  })), [people, opening, portraits, affinities])
  const [name, select] = useState('')
  const index = Math.max(0, people.findIndex(person => person.姓名 === name))
  const person = people[index]
  return <aside id="mobile-cast" className="scene-cast" aria-label="在场人物">
    {person ? <CastSheet key={person.姓名} {...props} people={people} portraits={portraits} index={index} select={select}
      onInspect={i => props.onInspect(props.people.indexOf(people[i]))} /> :
      <div className="cast-sheet">
        <div className="cast-roster"><CastHeading count={0} /></div>
        <div className="cast-profile">
          <CloudThunderFrame />
          <div className="cast-art cast-empty">
            <UserRound aria-hidden="true" strokeWidth={1} />
            <span>暂无在场人物</span>
          </div>
        </div>
      </div>}
  </aside>
}

function CastHeading({ count }: { count: number }) {
  return <h3><MapPin size={15} />在场人物<span>{String(count).padStart(2, '0')}</span></h3>
}

function CastSheet({ people, opening, index, select, onInspect, portraits, companions, busy, onCompanion }: Props & {
  index: number; select: (name: string) => void; portraits: ReadonlyMap<string, string>
}) {
  const person = people[index]
  const following = companions.includes(characterName(person.姓名))
  const { portrait, input, choose, reset, feedback } = usePortrait(portraitKey(opening, person.姓名), 'scene')
  const artName = scenePortraitName(person.姓名)
  const linked = useLinkedPortrait(artName)
  const override = portrait ?? portraits.get(person.姓名.trim())
  const image = override ?? linked ?? (index === 0 ? preview : undefined)
  return <div className="cast-sheet">
    <div className="cast-roster">
      <CastHeading count={people.length} />
      <div className="cast-faces">
        {people.map(({ 姓名 }, i) => <button key={姓名} type="button" title={姓名} aria-label={姓名}
          aria-pressed={i === index} onClick={() => i === index ? onInspect(index) : select(姓名)}>
          <CastFace name={姓名} storageKey={portraitKey(opening, 姓名)} selectedImage={i === index ? image : undefined}
            published={portraits.get(姓名.trim())} first={i === 0} />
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
  </div>
}
