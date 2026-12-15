import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, LockKeyhole, Search, X } from 'lucide-react'
import type { ChatSession } from './sillytavern/chat'
import { canonical, chapters, encounters, illustrations, mortalRoster, ensureCodex, type Encounter, type Episode, type Profile } from './codex'
import { collectionList, realms, type Category, type Discovery, type Realm, type Section, itemKey, introduction } from './catalog'
import './codex.css'

function Portrait({person, known}: {person:Profile; known:boolean}) {
  const {name, sex} = person
  const [failed, setFailed] = useState(false)
  const url = known && illustrations[name]
  if (!known) return <span className="folio-art unknown" data-sex={sex}>
    <span><LockKeyhole size={12} />未解锁</span>
  </span>
  return <span className="folio-art">
    {url && !failed ? <img src={url} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} /> :
      <><b aria-hidden="true">{name[0]}</b><small>{failed ? '立绘加载失败' : '立绘待补'}</small></>}
  </span>
}

function Biography({person, met, play}: {person:Profile; met:Encounter; play:(episode:Episode)=>void}) {
  const {record,peak} = met
  const stories = chapters(person, met)
  return <div className="folio-detail">
    {person.sex==='异' ? <ItemPortrait name={person.name} kind="灵兽" known/> : <Portrait person={person} known />}
    <article>
      <small>{person.region}　／　{person.place}</small>
      <h3>{person.name}</h3>
      <p>{person.bio}</p>
      {met.first && met.first!=='无' && <p className="folio-relation">初遇于{met.first}</p>}
      {stories.length > 0 && <>
        <h4>缘分篇章</h4>
        {peak !== undefined && <p className="folio-relation">好感 {record?.好感度 ?? peak}　最高 {peak}</p>}
        <div className="folio-chapters">
          {stories.map(({level,unlocked,episode}) =>
            <button type="button" key={level} disabled={!episode} data-open={unlocked} onClick={() => episode && play(episode)}>
              <b>好感 {level}</b>
              {episode ? '观看 · ' + episode.title : unlocked ? '已解锁 · 待补录' : '未解锁'}
            </button>)}
        </div>
      </>}
    </article>
  </div>
}

function Story({episode, finish}: {episode:Episode; finish:()=>void}) {
  const [page,setPage] = useState(0)
  const line = episode.lines[page]
  const last = page + 1 === episode.lines.length
  return <section className="folio-story">
    {line.backdrop && <img src={line.backdrop} alt="" referrerPolicy="no-referrer" />}
    <h3>{episode.title}</h3>
    <article aria-live="polite">
      {line.speaker && <b>{line.speaker}</b>}
      <p>{line.text}</p>
      <footer>
        <button disabled={!page} onClick={() => setPage(page-1)}>上一句</button>
        {page+1} / {episode.lines.length}
        <button onClick={() => last ? finish() : setPage(page+1)}>{last ? '读毕' : '下一句'}</button>
      </footer>
    </article>
  </section>
}

const views = {凡界:'mortal',灵界:'sect',仙界:'immortal',魔界:'demon'}
const groups: {title:string; cover:string; tabs:Category[]}[] = [
  {title:'人物',cover:'hongchen-silhouette.png',tabs:['男性','女性']},
  {title:'灵兽',cover:'lingshou-guardian.png',tabs:['灵兽']},
  {title:'灵药',cover:'xumi-gourd.png',tabs:['灵药鉴赏']},
  {title:'法器与功法',cover:'xumi-twin-swords.png',tabs:['法器鉴赏','功法鉴赏']},
]
// Hosted illustrations take precedence. Keys use the category and normalized name.
const itemIllustrations:Record<string,string> = {}
const sheets = {
  灵药鉴赏:{file:'medicines',names:['凝露草','青灵芝','赤血参','回灵丹','小还元丹','九转仙丹']},
  功法鉴赏:{file:'manuals',names:['天命蚕丝','九幽玄天神功','归息篇','太清大黄庭','太和天罡符箓']},
}
function ItemPortrait({kind,name,known}:{kind:Section;name:string;known:boolean}) {
  const [failed,setFailed]=useState(false)
  if(!known) return <span className="folio-art unknown" data-kind={kind}>
    <span><LockKeyhole size={12}/>未解锁</span>
  </span>
  const url=itemIllustrations[itemKey({kind,name})]
  const sheet=kind==='灵药鉴赏'||kind==='功法鉴赏'?sheets[kind]:undefined
  const index=sheet?.names.indexOf(name)??-1
  return <span className="folio-art item-art">
    {url && !failed ? <img src={url} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/> :
      sheet && index>=0 ? <span role="img" aria-label={name} style={{
        backgroundImage:'url(/ornaments/codex-'+sheet.file+'.webp)',
        backgroundPosition:(index%3)*50+'% '+Math.floor(index/3)*100+'%',
      }}/> :
      <><b aria-hidden="true">{name[0]}</b><small>{failed?'立绘加载失败':'立绘待补'}</small></>}
  </span>
}
type Leaf = {name:string; person?:Profile; met?:Encounter; item?:Discovery}

function Specimen({item}: {item:Discovery}) {
  return <div className="folio-detail specimen">
    <ItemPortrait kind={item.kind} name={item.name} known/>
    <article>
      <small>{item.realm}　／　{item.kind}</small>
      <h3>{item.name}</h3>
      <p className="folio-relation">{item.grade}</p>
      <h4>初次收录</h4>
      <p>{[item.first,item.source].filter(v=>v && v!=='无').join('　·　')}</p>
      <h4>鉴赏记载</h4>
      <p>{introduction(item)}</p>
    </article>
  </div>
}

export function CharacterCodex({chat,onClose}: {chat:ChatSession; onClose:()=>void}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [realm,chooseRealm] = useState<Realm>()
  const [category,chooseCategory] = useState<Category>()
  const [search,setSearch] = useState('')
  const [metOnly,setMetOnly] = useState(false)
  const [leaf,select] = useState<Leaf>()
  const [episode,play] = useState<Episode>()
  const book = useMemo(() => {
    const current=ensureCodex(chat)
    const seen=encounters(current)
    const roster=mortalRoster
    const items=current.discoveries
    function entries(r:Realm,k:Category):Leaf[] {
      const people=roster.filter(p=>p.realm===r && (p.sex==='异' ? k==='灵兽' : k===p.sex+'性'))
        .map(person=>({name:person.name,person,met:seen.get(person.name)}))
      const goods=k==='男性'||k==='女性' ? [] : collectionList(items,r,k)
      return [...people,...goods].sort((a:Leaf,b:Leaf)=>Number(!!(b.met||b.item))-Number(!!(a.met||a.item)))
    }
    return {entries,count:(r:Realm)=>roster.filter(p=>p.realm===r && seen.has(p.name)).length+items.filter(e=>e.realm===r).length}
  },[chat])
  const group=groups.find(g=>category && g.tabs.includes(category))
  function switchTab(tab:Category) {
    chooseCategory(tab)
    setSearch('')
    setMetOnly(false)
  }
  const rows=realm && category ? book.entries(realm,category) : []
  const list=rows.filter(p=>(!metOnly||p.met||p.item) && (p.name.includes(search.trim())||p.name===canonical(search)))
  const people=category==='男性'||category==='女性'

  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    return () => dialog.close()
  },[])
  useLayoutEffect(() => {
    modal.current?.querySelector<HTMLButtonElement>('header button')?.focus({preventScroll:true})
  },[realm,group,leaf,episode])
  function back() {
    if (episode) play(undefined)
    else if (leaf) select(undefined)
    else if (category) {chooseCategory(undefined);setSearch('');setMetOnly(false)}
    else if (realm) chooseRealm(undefined)
    else onClose()
  }

  return <dialog className="character-codex" ref={modal} aria-labelledby="folio-title"
    onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();if(!event.repeat)back()}}}
    onCancel={event => { event.preventDefault(); back() }}>
    <header>
      <span className="folio-seal">{realm?.[0]??'诸'}</span>
      <h2 id="folio-title">{group?.title??realm??'诸天图鉴'}</h2>
      <small>{category ? realm : realm ? '诸天图鉴' : '四界总览'}</small>
      {realm && <button onClick={back}><ArrowLeft size={16} />{episode ? '小传' : leaf ? '名录' : category ? '分类' : '四界'}</button>}
      <button aria-label="关闭图鉴" onClick={onClose}><X size={19} /></button>
    </header>
    {!realm && <div className="folio-portals">
      {realms.map((r,i)=><button key={r} disabled={r!=='凡界'} onClick={()=>chooseRealm(r)}>
        <img alt="" src={'/ornaments/codex-'+views[r]+'.webp'} />
        <small>卷　{'壹贰叁肆'[i]}</small><strong>{r}</strong>
        <span>{r==='凡界'?'已收录　'+book.count(r):'暂未开放'}</span>
      </button>)}
    </div>}
    {realm && !category && <div className="folio-sections">
      {groups.map(({title,cover,tabs})=>{
        const all=tabs.flatMap(tab=>book.entries(realm,tab))
        const count=all.filter(e=>e.met||e.item).length
        return <button key={title} onClick={()=>switchTab(tabs[0])}>
          <img alt="" src={'/ornaments/'+cover} />
          <strong>{title}</strong>
          <span>已收录　{count} / {all.length}</span>
        </button>
      })}
    </div>}
    {category && <div hidden={!!leaf} className="folio-index">
      <div className="folio-tools">
        {group && group.tabs.length>1 && <div className="folio-tabs" role="group" aria-label={group.title+'分类'}>
          {group.tabs.map(tab=><button type="button" key={tab} aria-pressed={category===tab}
            onClick={()=>{if(category!==tab) switchTab(tab)}}>{tab.replace('鉴赏','')}</button>)}
        </div>}
        <span>已收录　{rows.filter(e=>e.met||e.item).length} / {rows.length}</span>
        <label><input type="checkbox" checked={metOnly} onChange={e=>setMetOnly(e.target.checked)} />只看已解锁</label>
        <label><Search size={16}/><input type="search" placeholder={people?'查找姓名':'查找名称'} aria-label="查找条目" value={search} onChange={e=>setSearch(e.target.value)} /></label>
      </div>
      <div className={'folio-grid'+(people?'':' folio-items')} role="region" aria-label="图鉴名录" tabIndex={0} key={category+Number(metOnly)+search}>
        {list.map(p=><button key={p.name} disabled={!p.met&&!p.item} onClick={()=>select(p)}>
          {category==='男性'||category==='女性' ? p.person && <Portrait person={p.person} known={!!p.met}/> :
            <ItemPortrait kind={category} name={p.name} known={!!(p.met||p.item)}/>}
          <span className="folio-name">{p.name}</span>
          {p.item && <small>{p.item.grade||p.item.source}</small>}
        </button>)}
        {!list.length && <p>{search||metOnly?'没有符合条件的条目':people?'此界的人物小传尚待补录。':category==='灵兽'?'灵兽首次进入灵兽面板后收录。':'首次获得后，便会记入此卷。'}</p>}
      </div>
    </div>}
    {episode ? <Story episode={episode} finish={back}/> : leaf?.item ? <Specimen item={leaf.item}/> :
      leaf?.person && leaf.met && <Biography person={leaf.person} met={leaf.met} play={play}/>}
  </dialog>
}
