import { Children, useMemo, type ReactNode } from 'react'
import type { ChatSession } from './sillytavern/chat'
import { characterName, characterPanels } from './sillytavern/character-panels'
import { CharacterPanel } from './CharacterPanel'
import { Bird, BookOpen, Bug, Gem, ScanLine, Sword, UserRound } from 'lucide-react'
import { CloudThunderFrame } from './ImperialMotifs'
import { detailRecord } from './itemDetails'
import { npcPortrait } from './npcPortraits'
import { CharacterPortrait } from './SceneCast'
import type { ZhutianGameState } from './gameState'
import './item-detail.css'

const archiveIcons = { beast: Bird, insect: Bug, material: Gem, equipment: Sword, person: UserRound, record: BookOpen }

export function ItemDetail({ row, state, children, native, opening, chat }: { row: readonly string[]; state: ZhutianGameState; native?: boolean; children: ReactNode; opening: number; chat?: ChatSession }) {
  const record = detailRecord(state, row, native)
  const present = row[0].startsWith('在场 · ') ? state.在场人物.find(p => p.姓名 === row[1]) : undefined
  const person = record.type === 'person' || row[0].startsWith('在场 · ') || row[0] === '曾遇'
  const name = characterName(row[1])
  const panel = useMemo(() => person && chat ? characterPanels(chat, undefined, new Set([name])).get(name) : undefined, [chat, person, name])
  const Icon = archiveIcons[record.type]
  return <div className="item-detail">
    <figure className="item-detail-art" data-person={person} aria-label={row[1] + '的图鉴图位'}>
      <CloudThunderFrame />
      {person ? <CharacterPortrait key={opening + ':' + row[1]} name={row[1]} opening={opening}
        fallback={present && npcPortrait(present, opening)} /> :
        record.image ? <img src={record.image.src} alt={record.image.alt} /> : <div className="item-detail-art-empty">
        <Icon size={67} strokeWidth={.75} aria-hidden="true" />
        <span><ScanLine size={13} aria-hidden="true" /> 图鉴图位</span>
      </div>}
    </figure>
    <div className="item-detail-information">
      {panel ? <>
        <CharacterPanel panel={panel}/>
        {!!panel.bond?.羁绊记忆?.length && <div className="item-detail-sections">
          <section><h3>羁绊记录</h3><p>{panel.bond.羁绊记忆.join(' ')}</p></section>
        </div>}
      </> : <>
        <dl className="item-detail-facts">
          {record.facts.map(([label, value]) => <div key={label} data-fact={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        </dl>
        <div className="item-detail-sections">
          {record.sections.map(section => <section key={section.title}><h3>{section.title}</h3><p>{section.text}</p></section>)}
        </div>
      </>}
      {Children.toArray(children).length > 0 && <div className="item-detail-actions">{children}</div>}
    </div>
  </div>
}
