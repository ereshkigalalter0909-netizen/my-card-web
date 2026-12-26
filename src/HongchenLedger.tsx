import { useMemo, type ReactNode } from 'react'
import { BookOpen, ChevronDown, ChevronRight, Bookmark, X } from 'lucide-react'
import type { ZhutianGameState } from './gameState'
import { hongchenPanels, characterName } from './sillytavern/character-panels'
import type { ChatSession } from './sillytavern/chat'
import { sortedRows, type Sort } from './ledgerSort'
import './hongchen.css'

type Row = readonly string[]
type Props = {
  chat: ChatSession
  surface: string
  sort?: Sort
  busy: boolean
  onToggle: (name: string) => void
  sortControls: ReactNode
  onInspect: (item: Row) => void
}

function PersonSeal({ present }: { present: boolean }) {
  return <svg className="person-seal" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="40" cy="40" r="36" strokeDasharray="96 6 33 4 62 25" />
    <circle cx="40" cy="40" r="32" opacity=".6" />
    <path d="M9 22Q17 7 35 5M47 75Q64 73 74 53" strokeWidth="2.2"/>
    {present ? <>
      <path d="M40 54C26 44 35 31 40 20C45 31 54 44 40 54ZM40 54C25 51 25 39 22 31Q29 33 33 38M40 54C55 51 55 39 58 31Q51 33 47 38"/>
      <path d="M40 54Q24 58 16 42L26 44M40 54Q56 58 64 42L54 44M40 32V52M22 57Q38 53 55 59M34 61H44"/>
    </> : <>
      <circle cx="51" cy="28" r="5" />
      <path d="M14 49L24 40 27 41 37 25 44 38 47 37 54 46 60 43 67 50M37 25L34 40 31 42 28 49M35 36L39 38 43 45M17 53Q28 50 42 53T63 53M28 58Q39 56 49 59"/>
    </>}
  </svg>
}

function Bond({ person, id }: { person: ZhutianGameState['角色面板'][number]; id: string }) {
  const value = person.好感度
  const memories = person.羁绊记忆 ?? []
  const zero = 100 / 220 * 100
  const mark = (Math.max(-100, Math.min(120, value)) + 100) / 220 * 100
  return <div className="person-bond">
    <div className="bond-meter" role="meter" aria-label={person.姓名 + '好感'} aria-valuemin={-100} aria-valuemax={120} aria-valuenow={value}>
      好感
      <span className="bond-scale" title="好感范围 −100 至 120，中间刻度为 0">
        <i style={{ left: Math.min(zero, mark) + '%', width: Math.abs(mark - zero) + '%' }} />
        <b style={{ left: zero + '%' }} />
      </span>
      <strong>{value}<small> / 120</small></strong>
      <span>{person.关系阶段 !== '无' && person.关系阶段}</span>
    </div>
    <details>
      <summary id={id}><BookOpen size={15} />羁绊记忆 <span>{memories.length}</span><ChevronDown size={15} /></summary>
      {memories.length ? <ul>{memories.map((memory, i) => <li key={i}>{memory}</li>)}</ul> : <p>暂无羁绊记忆</p>}
    </details>
  </div>
}

export function HongchenLedger({ chat, sort, surface, busy, onToggle, sortControls, onInspect }: Props) {
  const people = useMemo(() => hongchenPanels(chat), [chat])
  const indexByName = new Map(people.map((p, i) => [p.name, i]))
  const pins = (chat.pinnedCharacters ?? []).filter(name => indexByName.has(characterName(name)))
  const rows = sortedRows(people.map(p => [p.present ? '在场 · ' + (p.threat ?? '相识') : '曾遇', p.name, p.status ?? '', p.realm ?? '']), sort)
  return <>
    <header className="people-heading">
      <h3 className="ink-title">红尘</h3>
      <span className="people-volume">卷七</span>
      <p>相识 <b>{people.length}</b> 人<span>·</span>在场 <b>{people.filter(p => p.present).length}</b> 人</p>
      {sortControls}
    </header>
    <div className="ledger-entries" id={`scroll-${surface}-hongchen`} tabIndex={0} role="region" aria-label="红尘列表">
      <div className="hongchen-pins">
        <strong><Bookmark size={15}/>每轮读取 · {pins.length}</strong>
        {pins.map(name => <button type="button" key={name} disabled={busy}
          aria-label={'取消标记' + name} onClick={() => onToggle(name)}>{name}<X size={13}/></button>)}
        <small>标记仅在本存档生效，离场后仍读取资料，不改变在场状态。</small>
      </div>
      {rows.map(item => {
        const name = item[1]
        const index = indexByName.get(name)!
        const p = people[index]
        const here = p.present
        const person = p.bond
        const pinned = pins.find(n => characterName(n) === name)
        return <article className="person-entry" key={item[0] + name} data-present={!!here}>
          <button className="person-overview" id={`btn-${surface}-hongchen-item-${index}`} onClick={() => onInspect(item)}>
            <PersonSeal present={!!here} />
            <span className="person-main">
              <span className="person-name"><b className="ink-title">{name}</b><span>{p.dead ? '已故' : here ? '在场' : '离场'}</span></span>
              <span className="person-bio">{[p.realm, p.level && (p.level + (p.projected ? "（推演）" : "")), p.ageLabel, p.outfit].filter(Boolean).join(" · ")}</span>
            </span>
            <span className="person-open">详情<ChevronRight size={16} /></span>
            <span className="person-state">{!here && <span>第 {p.floor} 层相见</span>}{[p.status, p.attitude].filter(Boolean).join("，") || "查看角色面板"}</span>
          </button>
          <button className="hongchen-pin" type="button" disabled={busy} aria-pressed={!!pinned}
            aria-label={'标记角色 ' + name} onClick={() => onToggle(pinned ?? name)}>
            <Bookmark size={15} fill={pinned ? 'currentColor' : 'none'}/>
            {pinned ? '已标记' : '标记角色'}
          </button>
          {person && <Bond person={person} id={`toggle-${surface}-bond${index ? '-' + index : ''}`} />}
        </article>
      })}
      {!rows.length && <p className="muted">尚未遇见主要女角色。相识后，即使离场也会留在红尘。</p>}
    </div>
  </>
}
