import { useEffect, useRef, useState } from 'react'
import { CalendarDays, ChevronRight, X } from 'lucide-react'
import { dateOf, fields, vitality, type Fields } from './calendar'
import { localSeason, stones } from './chronicle'
import { actions, closed, effects, events, isWar, occupied, placeStatus, type War, type Campaign, type Chronicle } from './worldEvents'
import { WarDispatch } from './WarDispatch'
import './chronicle.css'

export function ChroniclePanel({id,clock:c,raw,onDispatch}:{id:string;clock:Chronicle;raw:Fields;onDispatch:(kind?:War)=>void}) {
  const popup = useRef<HTMLDialogElement>(null)
  const [dispatch,setDispatch]=useState<(Campaign & {kind:War})[]>([])
  const shown = dispatch[0]?.kind
  useEffect(() => {
    onDispatch(shown)
    return () => onDispatch(undefined)
  }, [shown, onDispatch])
  const openBook=()=>{
    setDispatch([])
    popup.current?.showModal()
  }
  function replay(e:Campaign & {kind:War}){
    popup.current?.close()
    setDispatch([e])
  }
  const live = c.current
  const last = c.past.at(-1)
  const event = live ?? last
  const key = 'calendar-seen/' + id
  const stamp = event && [event.kind,event.start,event.end].join('/')
  const date = dateOf(c.day).label
  const {season,hint} = localSeason(c,fields(raw.世界定位))
  const life = vitality(c,fields(raw.用户面板).修为境界)
  const changes = effects(c)
  const status = live && placeStatus(c,[...occupied(live,c.day),...closed(live)].join('、'))
  const observed=useRef('')
  useEffect(() => {
    if (!stamp||observed.current===key+stamp) return
    observed.current=key+stamp
    // A single retreat can span a whole war and the opening of another one.
    const wars=(live?[...c.past,live]:c.past).filter(isWar)
    let unread=live&&isWar(live)?[live]:[]
    try {
      if (localStorage.getItem(key) === stamp) return
      unread=wars.filter(e=>!localStorage.getItem(key+'/'+e.kind+'/'+e.start))
      for(const e of unread)localStorage.setItem(key+'/'+e.kind+'/'+e.start,'1')
      localStorage.setItem(key,stamp)
    } catch { /* When storage is disabled, announce the current event once per mount. */ }
    if(unread.length){
      popup.current?.close()
      setDispatch(unread)
    }else popup.current?.showModal()
  }, [key,stamp,live,c.past])
  return <>
    {dispatch.length>0&&<WarDispatch key={dispatch[0].kind+dispatch[0].start} event={dispatch[0]} more={dispatch.length>1}
      onClose={()=>setDispatch([])} onRead={()=>dispatch.length>1?setDispatch(dispatch.slice(1)):openBook()}/>}
    <button type="button" className="sky-date" aria-label="查看天道年表" onClick={()=>popup.current?.showModal()}>
      <CalendarDays size={15}/><span>{date} · {season}</span>
      <strong>{live ? events[live.kind][0] : life.age+'岁 · '+life.label}</strong><ChevronRight size={15}/>
    </button>
    <dialog ref={popup} className="sky-book" aria-labelledby="sky-heading" onClick={e=>{if(e.target===popup.current)popup.current.close()}}>
      <div>
        <header><h2 id="sky-heading">天道年表</h2>
          <button type="button" aria-label="合上年表" onClick={()=>popup.current?.close()}><X size={20}/></button>
        </header>
        <div className="sky-scroll">
          <p className="sky-now">{date} · {season}　{hint}</p>
          <p>{life.age} 岁　{life.label}　灵石 ×{stones(raw)}</p>
          {c.receipts.map(line=><p className="sky-gold" key={line}>{line}</p>)}
          {event && <section className="sky-story">
            <div className="sky-banner" style={{backgroundImage:'linear-gradient(90deg,#0d1216f5 0%,#151619ce 42%,transparent 92%),url('+(isWar(event)?'/chronicle/'+event.kind:'/ornaments/codex-'+events[event.kind][4])+'.webp),linear-gradient(120deg,#442c28,#c5a477)'}}>
              <small>{live?'正在发生':'已落幕'} · {event.place}</small>
              <h3>{events[event.kind][0]}</h3>
              <small>{dateOf(event.start).label}起</small>
            </div>
            {isWar(event)&&<button type="button" className="sky-replay" onClick={()=>replay(event)}>重阅战报</button>}
            <p>{events[event.kind][1]}</p>
            {live ? <>
              <h4>天下形势</h4><p>{events[live.kind][2]}{status}</p>
              {live.kind==='star' && <p>惛飏或绯晏好感达百可牵制两将。巴尔好感达百可密谈斩首，事后须履约争位。</p>}
              {live.kind==='crown' && <p>诛灭其余圣祖及其军队可拥立巴尔。若三位盟友均满好感，可先联姻自立。</p>}
              {live.ally && <p>结盟 · {live.ally}</p>}
              <h4>应对之策</h4><p>{events[live.kind][3]}{live.prize && ' 机缘 · '+live.prize}</p>
              {live.kind==='frost' && live.lichDead && !live.phylacteryBroken && <p>玄晦肉身已灭，尚须摧毁命匣。</p>}
              {live.kind==='breach' && <p>先锋、中军、后军各有一位统领，击败统领也可使该军溃散。</p>}
              {live.until && <p>期限 · {dateOf(live.until).label}</p>}
              {!!live.done.length && <p>已达成 · {live.done.join('、')}</p>}
              <p className="sky-gold">当前目标 · {actions(live,raw,c.day).join('、')}</p>
            </> : <p>{event.result}</p>}
          </section>}
          {changes.map(line=><p key={line}>{line}</p>)}
          <h4>往事录</h4>
          {!last && <p>各地尚无大事记入年表。</p>}
          {[...c.past].reverse().map(e=><details key={e.kind+e.start}>
            <summary>{dateOf(e.start).year} 年　{events[e.kind][0]} · {e.place}</summary>
            {isWar(e)&&<button type="button" className="sky-replay" onClick={()=>replay(e)}>重阅战报</button>}
            <p>{events[e.kind][1]}{e.prize ?? ''}</p>
            <p>{e.done.join('、')}　{dateOf(e.end!).label} · {e.result}</p>
          </details>)}
        </div>
      </div>
    </dialog>
  </>
}
