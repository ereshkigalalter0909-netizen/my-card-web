import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, LockKeyhole, Search, X } from 'lucide-react'
import type { ChatSession } from './sillytavern/chat'
import { canonical, chapters, encounters, illustrations, mortalRoster, type Encounter, type Episode, type Profile } from './codex'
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
  const memories = record?.羁绊记忆?.filter(line => line && line !== '无')
  const stories = chapters(person, met)
  return <div className="folio-detail">
    <Portrait person={person} known />
    <article>
      <small>{person.region}　／　{person.place}</small>
      <h3>{person.name}</h3>
      <p>{person.bio}</p>
      <h4>此间缘分</h4>
      <p className="folio-relation">
        {[record?.境界,record?.关系阶段].filter(v => v && v !== '无').map((v,i) => <span key={i}>{v}</span>)}
        {peak !== undefined && <span>好感 {record?.好感度 ?? peak}　最高 {peak}</span>}
      </p>
      {met.first && <p>初遇于{met.first}</p>}
      {memories?.map((line,i) => <p key={i}>{line}</p>)}
      {stories.length > 0 && <>
        <h4>缘分篇章</h4>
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

export function CharacterCodex({chat,onClose}: {chat:ChatSession; onClose:()=>void}) {
  const modal = useRef<HTMLDialogElement>(null)
  const [sex,setSex] = useState('')
  const [search,setSearch] = useState('')
  const [metOnly,setMetOnly] = useState(false)
  const [person,select] = useState<Profile>()
  const [episode,play] = useState<Episode>()
  const seen = useMemo(() => encounters(chat),[chat])
  const met = person && seen.get(person.name)
  const list = mortalRoster.filter(p => (!sex || p.sex === sex) && (!metOnly || seen.has(p.name))
    && (p.name.includes(search.trim()) || p.name === canonical(search)))
    .sort((a,b) => Number(seen.has(b.name))-Number(seen.has(a.name)))

  useLayoutEffect(() => {
    const dialog = modal.current!
    dialog.showModal()
    return () => dialog.close()
  },[])
  function back() {
    if (episode) play(undefined)
    else if (person) select(undefined)
    else onClose()
  }

  return <dialog className="character-codex" ref={modal} aria-labelledby="folio-title"
    onCancel={event => { event.preventDefault(); back() }}>
    <header>
      <span className="folio-seal">凡</span><h2 id="folio-title">人物图鉴</h2>
      <small>已相识　<b>{seen.size}</b> / {mortalRoster.length}</small>
      {person && <button onClick={back}><ArrowLeft size={16} />{episode ? '小传' : '名录'}</button>}
      <button aria-label="关闭人物图鉴" onClick={onClose}><X size={19} /></button>
    </header>
    <div hidden={!!person} className="folio-index">
      <div className="folio-realms">
        <b>凡界</b>
        {['灵界','仙界','魔界'].map(realm => <button key={realm} disabled title="尚未开放"><LockKeyhole size={12} />{realm}</button>)}
      </div>
      <div className="folio-tools">
        {['','女','男'].map(key => <button key={key} aria-pressed={sex === key} onClick={() => setSex(key)}>{key ? key+'性' : '全部'}</button>)}
        <label><input type="checkbox" checked={metOnly} onChange={e => setMetOnly(e.target.checked)} />只看已相识</label>
        <label><Search size={16} /><input type="search" placeholder="查找姓名" aria-label="查找姓名" value={search} onChange={e => setSearch(e.target.value)} /></label>
      </div>
      <div className="folio-grid" role="region" aria-label="人物名录" tabIndex={0} key={sex + Number(metOnly) + search}>
        {list.map(p => <button key={p.name} disabled={!seen.has(p.name)} onClick={() => select(p)}>
          <Portrait person={p} known={seen.has(p.name)} />
          <span className="folio-name">{p.name}</span>
        </button>)}
        {!list.length && <p>{metOnly ? '本档尚未结识符合条件的人物' : '名录中未找到此人'}</p>}
      </div>
    </div>
    {person && met && (episode ? <Story episode={episode} finish={back} /> :
      <Biography person={person} met={met} play={play} />)}
  </dialog>
}
