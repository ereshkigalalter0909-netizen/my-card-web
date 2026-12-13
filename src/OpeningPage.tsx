import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { card, openingData, projectCard } from './card/state'
import { initial, difficulties, type DifficultyLevel } from './session'
import './opening.css'

const openings = card.stories
export type Start = { start: number; mode: DifficultyLevel }
const number = (i: number) => String(i + 1).padStart(2, '0')

export function OpeningPage({ name, onEnter, onBack }: { name: string; onEnter: (start: Start) => void; onBack: () => void }) {
  const [index, select] = useState(0)
  const [mode, setMode] = useState<DifficultyLevel>('困难')
  const { title, text, raw } = openingData(index, name)
  const { 世界定位: world, 用户面板: player } = projectCard(raw, initial, 0)
  function move(step: number) {
    const next = (index + step + openings.length) % openings.length
    select(next)
    document.getElementById('btn-opening-' + next)?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }

  return <div className="origins">
    <aside>
      <button id="btn-opening-back" data-sound="back" onClick={onBack}><ArrowLeft size={16}/> 返回登录</button>
      <h1 id="opening-title">选择开局</h1>
      <div className="origin-count"><span>卷目　{number(index)} / {openings.length}</span>
        <button id="btn-opening-prev" aria-label="上一卷" onClick={() => move(-1)}><ChevronUp /></button>
        <button id="btn-opening-next" aria-label="下一卷" onClick={() => move(1)}><ChevronDown /></button>
      </div>
      <nav aria-label="开局卷目">{openings.map(({title: name}, i) =>
        <button id={'btn-opening-' + i} key={name} aria-pressed={index === i} onClick={() => select(i)}><small>{number(i)}</small>{name}</button>
      )}</nav>
    </aside>
    <section>
      <article key={index} id="opening-story" tabIndex={0} aria-labelledby="opening-name">
        <span>{world.当前界域} · {world.当前大域}　／　{world.当前场景}</span>
        <h2 id="opening-name">{title}</h2>

        <dl>
          <div><dt>此身</dt><dd>{name} · {player.修为境界}</dd></div>
          <div><dt>本命功法</dt><dd>{player.主修功法[0] ?? '无'}</dd></div>
          <div><dt>本命法宝</dt><dd>{player.本命法宝}</dd></div>
        </dl>
        <div className="opening-prose">
          <details className="card-intro"><summary>角色卡说明 · {card.name}</summary><p>{card.introduction}</p></details>
          {text.split(/\n+/).map((line, i) => <p key={i}>{line}</p>)}
        </div>
      </article>
      <footer>
      <h3>天道难度</h3>
      <div className="origin-modes">{difficulties.map((level,i) => <button id={'btn-mode-' + i} key={level} aria-pressed={level === mode} onClick={() => setMode(level)}>{level}</button>)}</div>
      <button id="btn-enter-opening" data-sound="enter" onClick={() => { window.scrollTo(0,0); onEnter({ start: index, mode }) }}>以此身入局 <ArrowRight size={20}/></button>
      </footer>
    </section>
  </div>
}
