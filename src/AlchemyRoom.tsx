import { useState } from 'react'
import { BookOpen, Check, Flame, Leaf, Plus, Search, X } from 'lucide-react'
import { capacity, doses, herbsIn, matchRecipe, planBatch, recipes, type Recipe } from './alchemy'
import './alchemy.css'

type Props = {
  raw?: Record<string, unknown>
  pending?: Recipe
  busy: boolean
  onQueue: (recipe?: Recipe) => void
}

export function AlchemyRoom({ raw, pending, busy, onQueue }: Props) {
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(() => pending ? doses(pending) : [])
  const herbs = herbsIn(raw)
  const stock = new Map(herbs.map(item => [item.name, item.count]))
  const visible = herbs.filter(h => [h.name, h.kind, h.grade, h.effect].some(text => text.includes(query.trim())))
  const match = matchRecipe(selected)
  const ready = match && planBatch(raw, match)
  const remove = (i: number) => setSelected(selected.filter((_, index) => index !== i))
  return <div className="alchemy">
    <section className="herb-cabinet">
      <h3><Leaf size={20} />药材匣<small>{herbs.length} 味</small></h3>
      <label className="herb-search"><Search size={16} /><input type="search" value={query} onChange={e => setQuery(e.target.value)}
        aria-label="检索药材" placeholder="搜索药名、品阶或效用" /></label>
      <div className="herb-list">
        {visible.map(h => {
          const remaining = h.count - selected.filter(s => s === h.name).length
          return <button key={h.name} disabled={busy || remaining <= 0 || selected.length >= capacity}
            onClick={() => setSelected([...selected, h.name])} aria-label={`加入${h.name}，剩余${remaining}份`}>
            <span><small>{h.kind} · {h.grade}</small><strong>{h.name}</strong>{h.effect && <small>{h.effect}</small>}</span>
            <span>×{remaining} <Plus size={16} /></span>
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
      <div className="furnace-caption">入炉 <b>{selected.length}</b> / {capacity} 份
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
      <p>{selected.length ? '点击炉中药材，可逐份取回' : '每炉投药 2 至 9 份，同味可叠加'}</p>
    </section>
    <section className="formula-book">
      <h3><BookOpen size={20} />丹方谱<small>{recipes.length} 方</small></h3>
      <div className="formula-list">
        {recipes.map((r, index) => {
          const parts = Object.entries(r.药材)
          const enough = parts.every(([name, n]) => (stock.get(name) ?? 0) >= n)
          return <button key={index} disabled={busy || !enough} aria-pressed={match === r} onClick={() => setSelected(doses(r))}>
            <span><strong>{r.丹药.名称}</strong><small>{r.丹药.品阶}</small>
              <b>{match === r ? <><Check size={15} />已配</> : enough ? '按方配药' : '缺药'}</b></span>
            <span>{parts.map(([name, n]) => <small key={name} data-lack={(stock.get(name) ?? 0) < n}>{name} ×{n}</small>)}</span>
          </button>
        })}
        {!recipes.length && <p>尚未收录丹方。</p>}
      </div>
      <div className="batch-result" aria-live="polite">
        <small>本炉预计所得</small>
        <strong>{match ? match.丹药.名称 + ' ×' + match.丹药.数量 : selected.length < 2 ? '待配药' : '未匹配丹方'}</strong>
        <p>{match ? ready ? match.丹药.作用 : '请核对库存和同名物品。' : selected.length < 2 ? '选取药材，或点击备齐的丹方一键配药。' : '请按丹方核对药材名称和份数。'}</p>
      </div>
      <button id="btn-queue-alchemy" data-sound="confirm" disabled={busy || !ready} onClick={() => onQueue(match)}>
        <Flame size={19} />{pending ? '更新下轮丹方' : '下轮炼制'}
      </button>
      <p className="batch-note">随下一次行动发送，回复成功后结算。</p>
      {pending && <button className="discard-batch" disabled={busy} onClick={() => onQueue()}>撤下已备丹方</button>}
    </section>
  </div>
}
