import { dateOf } from './calendar'
import type { PersonalPanel } from './sillytavern/character-panels'
import './character-panel.css'

export function CharacterPanel({panel:p}: {panel:PersonalPanel}) {
  const facts = [
    ['年龄',p.ageLabel ?? (p.years ? '实岁未详 · 初见至今 '+p.years+' 年' : '实岁未详')],
    ['修为',p.level ?? '尚未探明'],
    ['界域',p.realm], ['状态',p.dead ? '已故' : p.status],
    ['关系',p.relation], ['好感',p.affinity], ['态度',p.attitude], ['威胁',p.threat],
  ]
  const showProgress = !p.dead && p.progress !== undefined && p.progress > 0
  return <section className="personal-panel" aria-label={p.name+'的角色面板'}>
    <div className="personal-title">
      <h3>角色面板</h3>
      <span>{p.present ? '在场' : '上次相见'} · 第 {p.floor} 层{p.seenDay !== undefined && ' · '+dateOf(p.seenDay).label}</span>
    </div>
    <dl>
      {facts.map(([label,value])=>value && <div key={label}><dt>{label}</dt><dd>{value}
        {label==='修为' && p.projected && <small>年表推演</small>}
      </dd></div>)}
    </dl>
    {(showProgress || p.projected) && <div className="personal-training">
      {p.projected && <span>上次记载为{p.baseLevel}</span>}
      {showProgress && <><span>本阶修行约 {p.progress}%</span>
        <progress aria-label="本阶修行" value={p.progress} max={100}/></>}
    </div>}
    <dl className="personal-notes">
      <div><dt>{p.defaultOutfit?'常服':p.present?'衣着':'上次衣着'}</dt><dd>{p.outfit ?? '尚无记载'}</dd></div>
      <div><dt>{p.present?'想法':'上次想法'}</dt><dd>{p.thought ?? '尚无记载'}</dd></div>
      {p.motive && p.motive!==p.thought && <div><dt>隐藏动机</dt><dd>{p.motive}</dd></div>}
    </dl>
    {p.changes.length > 0 && <details>
      <summary>衣着与想法的记录 · {p.changes.length}</summary>
      <ol>{p.changes.slice().reverse().map(({floor,label,value},i)=>
        <li key={i}><small>第 {floor} 层 · {label}</small>{value}</li>)}</ol>
    </details>}
  </section>
}
