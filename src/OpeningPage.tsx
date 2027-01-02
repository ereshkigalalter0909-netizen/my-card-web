import { useState } from 'react'
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react'
import { card } from './card/state'
import type { Identity } from './identity'
import { prepareOpening } from './sillytavern/chat'
import type { DifficultyLevel } from './session'
import './opening.css'

const openings = card.stories
export type Start = { start: number; mode: DifficultyLevel }
const number = (i: number) => String(i + 1).padStart(2, '0')

export function OpeningPage({ identity, mode, onEnter, onBack }: { identity: Identity; mode: DifficultyLevel; onEnter: (start: Start) => void; onBack: () => void }) {
  const [index, select] = useState(0)

  const { name, age, gender, race } = identity
  const { title, text, data } = prepareOpening(index, mode, name, identity)
  const { 世界定位: world, 用户面板: player } = data.state
  function move(step: number) {
    const next = (index + step + openings.length) % openings.length
    select(next)
    document.getElementById('btn-opening-' + next)?.scrollIntoView({ block: 'nearest', inline: 'center' })
  }

  return <div className="origins">
    <aside>
      <button id="btn-opening-back" data-sound="back" onClick={onBack}><ArrowLeft size={16}/> 返回</button>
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
          <div><dt>此身</dt><dd>{name} · {gender} · {race} · {age} 岁 · {player.修为境界}</dd></div>
          <div><dt>生命</dt><dd>{player.生命} / {player.生命上限}</dd></div>
          <div><dt>法力</dt><dd>{player.灵力} / {player.灵力上限}</dd></div>
          <div><dt>修炼天资</dt><dd>{player.修炼天资 === '十绝体' ? player.特殊体质 : player.修炼天资 + '等'}</dd></div>
          <div><dt>天赋神通</dt><dd>{player.天赋神通?.join('、') || '未选择'}</dd></div>
          <div><dt>本命功法</dt><dd>{player.主修功法[0] ?? '无'}</dd></div>
          <div><dt>本命法宝</dt><dd>{player.本命法宝}</dd></div>
        </dl>
        <div className="opening-prose">
          <details className="card-intro"><summary>查看样貌、属性与开局状态</summary>
            <p>{identity.appearance}</p>
            <p>{Object.entries(player.先天属性 ?? {}).map(([k,v]) => k + ' ' + v).join('　')}</p>
            <p>{player.当前状态.join('、') || '暂无状态记录'}</p>
          </details>
          <details className="card-intro"><summary>角色卡说明 · {card.name}</summary><p>{card.introduction}</p></details>
          {text.split(/\n+/).map((line, i) => <p key={i}>{line}</p>)}
        </div>
      </article>
      <footer>
      <h3>天道难度 · {mode}</h3>
      <button id="btn-enter-opening" data-sound="enter" onClick={() => { window.scrollTo(0,0); onEnter({ start: index, mode }) }}>以此身入局 <ArrowRight size={20}/></button>
      </footer>
    </section>
  </div>
}
