import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, LockKeyhole, Search, X } from 'lucide-react'
import type { ChatSession } from './sillytavern/chat'
import { canonical, chapters, encounters, matchesProfile, rosterForRealm, ensureCodex, type Encounter, type Episode, type Profile } from './codex'
import { linkedPortraits, portraitOptions } from './linkedPortraits'
import { PortraitImage, PortraitSwitch } from './PortraitImage'
import { useLinkedPortrait, usePortraitAffinities } from './usePortrait'
import { preloadPortraits } from './portraitCache'
import { collectionList, isOpenRealm, realms, sections, medicineType, medicineTypes, type MedicineType, type Category, type Discovery, type Realm, type Section, introduction } from './catalog'
import { ItemIllustration } from './ItemIllustration'
import './codex.css'

function Portrait({person, known}: {person:Profile; known:boolean}) {
  const {name, sex} = person
  if (!known) return <span className="folio-art unknown" data-sex={sex}>
    <span><LockKeyhole size={12} />未解锁</span>
  </span>
  return <FolioPortrait name={name} />
}

function FolioPortrait({name,detail=false}: {name:string;detail?:boolean}) {
  const artName = canonical(name)
  const url = useLinkedPortrait(artName)
  const fallback = <><b aria-hidden="true">{name[0]}</b><small>{url ? '立绘加载失败' : '立绘待补'}</small></>
  return <span className="folio-art">
    {url ? <PortraitImage src={url} alt={name} lazy fallback={fallback}/> : fallback}
    {detail && <PortraitSwitch name={artName}/>}
  </span>
}

function Biography({person, met, play}: {person:Profile; met:Encounter; play:(episode:Episode)=>void}) {
  const {record,peak} = met
  const stories = chapters(person, met)
  return <div className="folio-detail">
    {person.sex==='异' ? <ItemPortrait name={person.name} kind="灵兽" known/> : <FolioPortrait name={person.name} detail />}
    <article>
      <small>{person.region}　／　{person.place}</small>
      <h3>{person.name}</h3>
      {person.office && <small>{person.office}</small>}
      {!!person.titles?.length && <p className="folio-relation">名号　{person.titles.join('、')}</p>}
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
const categories: Category[] = ['男性','女性',...sections]
const categoriesWithPending: Category[] = [...categories,'人物待考']
const demonLabels:Partial<Record<Category|MedicineType,string>> = {
  灵兽:'魔兽', 灵药鉴赏:'魔药鉴赏', 法器鉴赏:'魔器鉴赏', 药草:'药材', 丹药:'丹药与药饮',
}
const immortalLabels:Partial<Record<Category|MedicineType,string>> = {
  灵兽:'仙兽', 灵药鉴赏:'仙药鉴赏', 法器鉴赏:'仙器鉴赏', 药草:'药材', 丹药:'仙丹与药露',
}
function caption(realm:Realm|undefined,kind:Category|MedicineType) {
  if(realm==='仙界') return immortalLabels[kind]??kind
  return realm==='魔界' ? demonLabels[kind]??kind : kind
}
const isPeople = (k?:Category) => k==='男性'||k==='女性'||k==='人物待考'
const personCategory = (p:Profile) => p.sex==='异' ? '灵兽' : p.sex==='未详' ? '人物待考' : p.sex+'性'
function ItemPortrait({kind,name,known}:{kind:Section;name:string;known:boolean}) {
  if(!known) return <span className="folio-art unknown" data-kind={kind}>
    <span><LockKeyhole size={12}/>未解锁</span>
  </span>
  if (kind==='灵兽' && linkedPortraits.has(name)) return <FolioPortrait name={name} />
  return <span className="folio-art item-art">
    <ItemIllustration kind={kind} name={name} fallback={failed =>
      <><b aria-hidden="true">{name[0]}</b><small>{failed?'立绘加载失败':'立绘待补'}</small></>} />
  </span>
}
type Leaf = {name:string; person?:Profile; met?:Encounter; item?:Discovery}

function Specimen({item}: {item:Discovery}) {
  return <div className="folio-detail specimen">
    <ItemPortrait kind={item.kind} name={item.name} known/>
    <article>
      <small>{item.realm}　／　{caption(item.realm,item.kind)}</small>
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
  const [medicine,setMedicine] = useState<MedicineType>('药草')
  const [search,setSearch] = useState('')
  const [metOnly,setMetOnly] = useState(false)
  const [region,setRegion] = useState('')
  const [leaf,select] = useState<Leaf>()
  const [episode,play] = useState<Episode>()
  const affinities = usePortraitAffinities()
  const book = useMemo(() => {
    const current=ensureCodex(chat)
    const seen=encounters(current)
    const items=current.discoveries
    function entries(r:Realm,k:Category):Leaf[] {
      const people=rosterForRealm(r).filter(p=>personCategory(p)===k)
        .map(person=>({name:person.name,person,met:seen.get(person.name)}))
      const goods=isPeople(k) ? [] : collectionList(items,r,k)
      return [...people,...goods].sort((a:Leaf,b:Leaf)=>Number(!!(b.met||b.item))-Number(!!(a.met||a.item)))
    }
    const beasts=items.filter(e=>isOpenRealm(e.realm) && e.kind==='灵兽').map(e=>e.name)
    const art=[...seen.keys(),...beasts].map(canonical).flatMap(name=>portraitOptions(name,affinities.get(name)))
    return {entries,art,count:(r:Realm)=>rosterForRealm(r).filter(p=>seen.has(p.name)).length+items.filter(e=>e.realm===r).length}
  },[chat,affinities])
  useEffect(() => preloadPortraits(book.art), [book])
  const entries=realm && category ? book.entries(realm,category) : []
  const groups=category==='灵药鉴赏' ? medicineTypes.map(type=>({
    type, rows:entries.filter(entry=>medicineType(entry)===type),
  })) : undefined
  const rows=groups?.find(group=>group.type===medicine)?.rows ?? (region ? entries.filter(p=>p.person?.region===region) : entries)
  const query=search.trim()
  const list=rows.filter(p=>(!metOnly||p.met||p.item) && (p.person ? matchesProfile(p.name,query) : p.name.includes(query)))
  const people=isPeople(category)
  const regions=people && realm && realm!=='凡界'
    ? [...new Set(rosterForRealm(realm).filter(p=>personCategory(p)===category).map(p=>p.region))] : []

  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    return () => dialog.close()
  },[])
  useLayoutEffect(() => {
    modal.current?.querySelector<HTMLButtonElement>('header button')?.focus({preventScroll:true})
  },[realm,category,leaf,episode])
  function back() {
    if (episode) play(undefined)
    else if (leaf) select(undefined)
    else if (category) {chooseCategory(undefined);setMedicine('药草');setSearch('');setMetOnly(false);setRegion('')}
    else if (realm) chooseRealm(undefined)
    else onClose()
  }

  return <dialog className="character-codex" ref={modal} aria-labelledby="folio-title"
    onKeyDown={event=>{if(event.key==='Escape'){event.preventDefault();if(!event.repeat)back()}}}
    onCancel={event => { event.preventDefault(); back() }}>
    <header>
      <span className="folio-seal">{realm?.[0]??'诸'}</span>
      <h2 id="folio-title">{category ? caption(realm,category) : realm??'诸天图鉴'}</h2>
      <small>{category ? realm : realm ? '诸天图鉴' : '四界总览'}</small>
      {realm && <button onClick={back}><ArrowLeft size={16} />{episode ? '小传' : leaf ? '名录' : category ? '分类' : '四界'}</button>}
      <button aria-label="关闭图鉴" onClick={onClose}><X size={19} /></button>
    </header>
    {!realm && <div className="folio-portals">
      {realms.map((r,i)=><button key={r} disabled={!isOpenRealm(r)} onClick={()=>chooseRealm(r)}>
        <img alt="" src={'/ornaments/codex-'+views[r]+'.webp'} />
        <small>卷　{'壹贰叁肆'[i]}</small><strong>{r}</strong>
        <span>{isOpenRealm(r)?'已收录　'+book.count(r):'暂未开放'}</span>
      </button>)}
    </div>}
    {realm && !category && <div className="folio-sections">
      {(realm==='灵界'||realm==='仙界'?categoriesWithPending:categories).map(kind=>{
        const all=book.entries(realm,kind)
        const count=all.filter(e=>e.met||e.item).length
        return <button key={kind} className={kind==='人物待考'?'folio-pending':undefined} onClick={()=>chooseCategory(kind)}>
          {kind==='人物待考'?<span>人物待考</span>:<strong>{caption(realm,kind)}</strong>}
          <span>已收录　{count} / {all.length}</span>
        </button>
      })}
    </div>}
    {category && <div hidden={!!leaf} className="folio-index">
      <div className="folio-tools">
        {groups ? <div className="folio-medicines" role="group" aria-label={realm==='仙界'?'仙药分类':realm==='魔界'?'魔药分类':'灵药分类'}>
          {groups.map(({type,rows})=><button key={type} aria-pressed={medicine===type}
            onClick={()=>{if(type!==medicine){setMedicine(type);setSearch('')}}}>
            {caption(realm,type)}<small>{rows.filter(e=>e.item).length} / {rows.length}</small>
          </button>)}
        </div> : <span>已收录　{rows.filter(e=>e.met||e.item).length} / {rows.length}</span>}
        {regions.length>0 && <select aria-label="所在地域" value={region} onChange={e=>setRegion(e.target.value)}>
          <option value="">全部地域</option>
          {regions.map(place=><option key={place} value={place}>{place}</option>)}
        </select>}
        <label><input type="checkbox" checked={metOnly} onChange={e=>setMetOnly(e.target.checked)} />只看已解锁</label>
        <label><Search size={16}/><input type="search" placeholder={people?'查找姓名':'查找名称'} aria-label="查找条目" value={search} onChange={e=>setSearch(e.target.value)} /></label>
      </div>
      <div className={'folio-grid'+(people?'':' folio-items')} role="region" aria-label="图鉴名录" tabIndex={0} key={category+medicine+Number(metOnly)+search+region}>
        {list.map(p=><button key={p.name} aria-label={p.name+(!p.met&&!p.item?'，未解锁':'')} disabled={!p.met&&!p.item} onClick={()=>select(p)}>
          {people ? p.person && <Portrait person={p.person} known={!!p.met}/> :
            <ItemPortrait kind={category} name={p.name} known={!!(p.met||p.item)}/>}
          <span className="folio-name">{p.name}</span>
          {p.item && <small>{p.item.grade||p.item.source}</small>}
        </button>)}
        {!list.length && <p>{search||metOnly||region?'没有符合条件的条目':people?'此界的人物小传尚待补录。':category==='灵兽'?'灵兽首次进入灵兽面板后收录。':'首次获得后，便会记入此卷。'}</p>}
      </div>
    </div>}
    {episode ? <Story episode={episode} finish={back}/> : leaf?.item ? <Specimen item={leaf.item}/> :
      leaf?.person && leaf.met && <Biography person={leaf.person} met={leaf.met} play={play}/>}
  </dialog>
}
