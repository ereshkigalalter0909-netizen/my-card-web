import { useState } from 'react'
import { BookOpen, Check, Flame, Leaf, Plus, Search, X } from 'lucide-react'
import { capacity, rate, doses, herbsIn, matchRecipe, planBatch, recipes, type Recipe } from './alchemy'
import { pillNotes } from './pill'
import { ItemIllustration } from './ItemIllustration'
import './alchemy.css'

const groupOf=(recipe:Recipe)=>recipe.分类 ?? '回灵与补益类'
const groups=[...new Set(recipes.map(groupOf))]

type Props = {
  raw?: Record<string, unknown>
  build?: import('./creation').Build
  pending?: Recipe
  busy: boolean
  onQueue: (recipe?: Recipe) => void
}

export function AlchemyRoom({ raw, build, pending, busy, onQueue }: Props) {
  const [query, setQuery] = useState('')
  const [group,setGroup]=useState('')
  const [selected, setSelected] = useState(() => pending ? doses(pending) : [])
  const herbs = herbsIn(raw)
  const enoughFor=(r:Recipe,name:string)=>herbs.some(h=>h.name===name&&h.age>=(r.年份?.[name]??1)&&h.count>=r.药材[name])
  const visible = herbs.filter(h => [h.name, h.kind, h.grade, h.effect].some(text => text.includes(query.trim())))
  const match = matchRecipe(selected)
  const formulas=recipes.filter(r=>!group || groupOf(r)===group)
  const ready = match && planBatch(raw, match)
  const remove = (i: number) => setSelected(selected.filter((_, index) => index !== i))
  return <div className="alchemy">
    <section className="herb-cabinet">
      <h3><Leaf size={20} />药材匣<small>{herbs.length} 味</small></h3>
      <label className="herb-search"><Search size={16} /><input type="search" value={query} onChange={e => setQuery(e.target.value)}
        aria-label="检索药材" placeholder="搜索药名、品阶或效用" /></label>
      <div className="herb-list">
        {visible.map(h => {
          const added = selected.includes(h.name)
          return <button key={h.key} disabled={busy || added || selected.length >= capacity}
            onClick={() => setSelected([...selected, h.name])} aria-label={h.name+(added?'已入炉':'加入丹炉')}>
            <span><small>{h.kind} · {h.grade} · {h.age}年</small><strong>{h.name}</strong>{h.effect && <small>{h.effect}</small>}</span>
            <span>{added ? '已入炉' : <>×{h.count} <Plus size={16} /></>}</span>
          </button>
        })}
        {!visible.length && <div className="empty-herbs">
          <Leaf size={38} strokeWidth={1} />
          <strong>{herbs.length ? '未找到相符药材' : '药匣尚空'}</strong>
          <p>{herbs.length ? '试试其他药名或品阶。' : '在行旅中采集或购得草药、灵药后，便可在此选药。'}</p>
        </div>}
      </div>
    </section>
    <section className="furnace" aria-label="丹炉">
      <div className="furnace-caption">入炉 <b>{selected.length}</b> 味
        <button disabled={busy || !selected.length} onClick={() => setSelected([])}>清空</button>
      </div>
      <div className="furnace-dial" data-ready={!!ready}>
        <img src="/ornaments/bronze-furnace.svg" alt="" />
        {Array.from({ length: capacity }, (_, i) => {
          const angle = 2 * Math.PI * i / capacity
          const style = { left: 50 + 41 * Math.sin(angle) + '%', top: 50 - 41 * Math.cos(angle) + '%' }
          const name = selected[i]
          return name ? <button className="dose" key={i} style={style} disabled={busy} onClick={() => remove(i)}
            title={`移出${name}`} aria-label={`移出第${i + 1}份${name}`}><span>{name}</span><X size={12} /></button> :
            <span key={i} className="dose" style={style} aria-hidden="true">{'一二三四五六七八九'[i]}</span>
        })}
      </div>
      <p>{selected.length ? '点击炉中药材即可取回' : '每味一份，优先消耗达标的低年份药材'}</p>
    </section>
    <section className="formula-book">
      <h3><BookOpen size={20} />丹方谱
        <select aria-label="丹方分类" value={group} onChange={e=>setGroup(e.target.value)}>
          <option value="">全部丹方</option>
          {groups.map(g=><option key={g}>{g}</option>)}
        </select>
      </h3>
      <div className="formula-list" key={group}>
        {formulas.map(r => {
          const parts = doses(r)
          const enough = parts.every(name=>enoughFor(r,name))
          const pill=r.丹药
          return <div className="formula-entry" key={pill.名称}>
            <button disabled={busy || !enough} aria-pressed={match === r} onClick={() => setSelected(parts)}>
              <span className="formula-art" aria-hidden="true">
                <ItemIllustration kind="灵药鉴赏" name={pill.名称} fallback={() => '丹'} />
              </span>
              <span className="formula-heading">
                <span><strong>{pill.名称}</strong><small>成丹 {rate(r,build)}% · {pill.适用境界 ?? pill.定位 ?? pill.品阶}</small></span>
                <b>{match === r ? <><Check size={15} />已配</> : enough ? '按方配药' : '缺药'}</b></span>
              <span className="formula-parts">{parts.map(name => <small key={name} data-lack={!enoughFor(r,name)}>{name}{r.年份?.[name]?` ≥${r.年份[name]}年`:""}</small>)}</span>
            </button>
            <details><summary>{pill.禁忌?'功效与禁忌':pill.限制?'功效与限制':'查看功效'}</summary>
              <p>{pill.作用}</p>
              {pillNotes(pill).map(note=><p key={note}>{note}</p>)}
            </details>
          </div>
        })}
        {!recipes.length && <p>尚未收录丹方。</p>}
      </div>
      <div className="batch-result" aria-live="polite">
        <small>{match?'成丹率 '+rate(match,build)+'%':'本炉预计所得'}</small>
        <strong>{match ? match.丹药.名称 : selected.length < 2 ? '待配药' : '未匹配丹方'}</strong>
        <p>{match ? ready ? match.丹药.作用 : '请核对药龄、库存和同名物品。' : selected.length < 2 ? '选取药材，或点击备齐的丹方一键配药。' : '请按丹方核对药材名称。'}</p>
        {match?.丹药.禁忌 && <p className="formula-warning">禁忌 · {match.丹药.禁忌}</p>}
      </div>
      <button id="btn-queue-alchemy" data-sound="confirm" disabled={busy || !ready} onClick={() => onQueue(match)}>
        <Flame size={19} />{pending ? '更新下轮丹方' : '下轮炼制'}
      </button>
      <p className="batch-note">回复成功后结算，炼制失败也会耗材。</p>
      {pending && <button className="discard-batch" disabled={busy} onClick={() => onQueue()}>撤下已备丹方</button>}
    </section>
  </div>
}
