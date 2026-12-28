import { useMemo, useState } from 'react'
import { Pin, Plus, Trash2 } from 'lucide-react'
import { newChatId, type ChatSession } from './sillytavern/chat'
import { characterMemories } from './sillytavern/character-memory'
import { aliases } from './sillytavern/character-aliases'
import { characterName, uniqueCharacterNames } from './sillytavern/character-panels'
import { CharacterPanel } from './CharacterPanel'
import { categories, interval, roundCount, memories, recall, reviseMemory, type Memory } from './sillytavern/memory'
import './memory.css'

type Props = {
  chat: ChatSession
  draft: string
  busy: boolean
  save: (next: ChatSession) => Promise<void>
  onToggle: (name: string) => void
  onCompanion: (name: string) => void
}

export function MemoryPanel({ chat, draft, busy, save, onToggle, onCompanion }: Props) {
  const [people, setPeople] = useState(false)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [selected, setSelected] = useState('')
  const [edit, setEdit] = useState<Memory>()
  const [notice, setNotice] = useState('')
  const rows = useMemo(() => memories(chat), [chat])
  const hits = useMemo(() => recall(chat, draft), [chat, draft])
  const visible = (filter === '候选' ? hits : rows).filter(row =>
    (!filter || filter === '候选' || filter === row.category) &&
    [row.title, row.keywords, row.text, '第' + row.floor + '层'].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
  const active = visible.find(row => row.id === selected) ?? visible[0]
  const remaining = interval - roundCount(chat) % interval
  const enabled = chat.memoryEnabled !== false

  async function persist(next: ChatSession, message: string) {
    setNotice('')
    try {
      await save(next)
      setNotice(message)
      if (edit) {
        setSelected(edit.id)
        setQuery('')
        setFilter('')
        setEdit(undefined)
      }
    } catch { setNotice('保存失败，请检查浏览器存储空间后重试。') }
  }
  function begin(row?: Memory) {
    setNotice('')
    setEdit(row ?? { id: newChatId(), floor: chat.messages.length, category: '其他', title: '', text: '', keywords: '', enabled: true, pinned: false })
  }

  return <section className="memory-panel">
    <div className="memory-tabs" role="group" aria-label="记忆分类">
      <button type="button" aria-pressed={!people} onClick={()=>setPeople(false)}>剧情记忆</button>
      <button type="button" aria-pressed={people} disabled={!!edit} onClick={()=>setPeople(true)}>角色记忆</button>
    </div>
    <div className="memory-bar">
      <label><input type="checkbox" checked={enabled} disabled={busy || !!edit}
        onChange={() => void persist({ ...chat, memoryEnabled: !enabled, updatedAt: Date.now() }, enabled ? '已暂停调用，纪要仍会保留。' : '已开启记忆调用。')}/>调用记忆</label>
      <small>第 {chat.messages.length} 层{!people && ' · 共 ' + rows.length + ' 条'}</small>
      {!people && <button type="button" disabled={busy || !!edit} onClick={() => begin()}><Plus size={15}/>新增记忆</button>}
    </div>
    {people ? <CharacterMemoryPanel chat={chat} busy={busy} onToggle={onToggle} onCompanion={onCompanion}/> : <>
    <p className="memory-tip">每 {interval} 轮合记一条，距下次记录还差 {remaining} 轮。开启调用后，最多 8 条相关记忆会随下一轮发送给所选接口，置顶优先。</p>
    {edit ? <form onSubmit={e => {
      e.preventDefault()
      if (busy || !edit.title.trim() || !edit.text.trim()) return
      const value = { ...edit, title: edit.title.trim(), text: edit.text.trim(), keywords: edit.keywords.trim() }
      void persist(reviseMemory(chat, { id: edit.id, value }), '已保存到当前存档，原对话保持不变。')
    }}>
      <div className="memory-fields">
        <input aria-label="记忆标题" placeholder="记忆标题" required autoFocus value={edit.title} onChange={e => setEdit({ ...edit, title: e.target.value })}/>
        <select aria-label="记忆分类" value={edit.category} onChange={e => setEdit({ ...edit, category: e.target.value as Memory['category'] })}>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      <input aria-label="关联词" placeholder="关联词，如人名、地名，用逗号分隔" value={edit.keywords} onChange={e => setEdit({ ...edit, keywords: e.target.value })}/>
      <textarea aria-label="记忆正文" placeholder="写下需要记住的事…" required value={edit.text} onChange={e => setEdit({ ...edit, text: e.target.value })}/>
      <div className="memory-bar">
        <label><input type="checkbox" checked={edit.enabled} onChange={e => setEdit({ ...edit, enabled: e.target.checked })}/>启用</label>
        <label><input type="checkbox" checked={edit.pinned} onChange={e => setEdit({ ...edit, pinned: e.target.checked })}/>置顶</label>
        <button type="button" disabled={busy} onClick={() => setEdit(undefined)}>取消</button>
        <button className="primary" disabled={busy || !edit.title.trim() || !edit.text.trim()}>保存记忆</button>
      </div>
    </form> : <>
      <div className="memory-fields">
        <input type="search" aria-label="搜索记忆" placeholder="搜索标题、关联词、正文或楼层" value={query} onChange={e => setQuery(e.target.value)}/>
        <select aria-label="筛选记忆" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">全部记忆</option><option value="候选">本轮候选</option>
          {categories.map(c => <option key={c}>{c}</option>)}
        </select>
      </div>
      {filter === '候选' && <small>按当前输入和近期剧情排序，实际发送内容受上下文长度限制。</small>}
      {active ? <div className="memory-pages">
        <div className="memory-list" key={query + ':' + filter}>
          {visible.map(row => <button key={row.id} type="button" aria-current={active === row}
            onClick={() => { setSelected(row.id); setNotice('') }}>
            <small>{row.pinned && <Pin size={12}/>} 第 {row.floor} 层 · {row.category}{!row.enabled && ' · 已停用'}</small>
            <span>{row.title}</span>
          </button>)}
        </div>
        <article key={active.id}>
          <header><button disabled={busy} onClick={() => begin(active)}>编辑</button>
            <button disabled={busy} onClick={() => {
              if (window.confirm('删除这条记忆？原对话将保留。')) void persist(reviseMemory(chat, { id: active.id, value: null }), '已删除记忆。')
            }}><Trash2 size={14}/>删除</button></header>
          <h3>{active.title}</h3>
          {active.keywords && <small>关联词 · {active.keywords}</small>}
          <p>{active.text}</p>
        </article>
      </div> : <p className="memory-empty">{filter === '候选' && !enabled ? '记忆调用已关闭。' : rows.length ? '暂无符合条件的记忆。' : '尚无记忆，可手动新增或等待下一次自动记录。'}</p>}
    </>}
    </>}
    {notice && <p role="status">{notice}</p>}
  </section>
}

function CharacterMemoryPanel({chat,busy,onToggle,onCompanion}: Pick<Props,'chat'|'busy'|'onToggle'|'onCompanion'>) {
  const [query,setQuery] = useState('')
  const [selected,setSelected] = useState('')
  const people = useMemo(()=>characterMemories(chat),[chat])
  const key = query.trim().toLowerCase()
  const visible = people.filter(p=>!key || p.name.toLowerCase().includes(key) ||
    Object.entries(aliases).some(([alias,name])=>name === p.name && alias.toLowerCase().includes(key)) ||
    p.panel?.changes.some(row=>row.value.toLowerCase().includes(key)) ||
    p.entries.some(row=>('第' + row.floor + '层' + row.kind + row.text).toLowerCase().includes(key)))
  const active = visible.find(p=>p.name === selected) ?? visible[0]
  const roster = uniqueCharacterNames(chat.variables.companions)
  const pins = uniqueCharacterNames(chat.pinnedCharacters)
  const nearby = new Set(chat.variables.state.在场人物.map(p => characterName(p.姓名)))
  return <>
    <p className="memory-tip">根据本存档的楼层快照和正文整理。开启调用后，在场或随行且已加载设定的角色会带上相关旧忆。</p>
    <div className="hongchen-pins">
      <strong>随行角色 · {roster.length}</strong>
      {roster.map(name => <button type="button" key={name} disabled={busy}
        onClick={() => onCompanion(name)}>取消随行 · {name}</button>)}
      {[...nearby].filter(name => name && !roster.includes(name)).map(name => <button type="button" key={name} disabled={busy}
        onClick={() => onCompanion(name)}>设为随行 · {name}</button>)}
      <small>可从附近角色中选择随行者。跨界后每轮仍读取设定，离队时请手动取消。</small>
    </div>
    {!!pins.length && <div className="hongchen-pins">
      <strong>每轮读取</strong>
      {pins.map(name=><button type="button" key={name} disabled={busy}
        onClick={()=>onToggle(name)}>取消标记 · {name}</button>)}
    </div>}
    <input aria-label="搜索角色记忆" type="search" value={query} onChange={e=>setQuery(e.target.value)}
      placeholder="搜索姓名、别名、衣着、想法、往事或楼层"/>
    {active ? <div className="memory-pages">
      <div className="memory-list" key={query}>
        {visible.map(person=><button type="button" key={person.name} aria-current={active === person}
          onClick={()=>setSelected(person.name)}>
          <small>{person.present ? '在场' : '离场'} · {person.entries.length} 条</small>
          <span>{person.name}</span>
        </button>)}
      </div>
      <article key={active.name} aria-label={active.name + '的过往记忆'}>
        <h3>{active.name}</h3>
        {active.panel && <CharacterPanel panel={active.panel}/>}
        <h3>过往记忆</h3>
        {!active.entries.length && <p>尚无相处片段。</p>}
        {active.entries.slice().reverse().map((row,i)=><p key={i}>
          <small>第 {row.floor} 层 · {row.kind}</small><br/>{row.text}
        </p>)}
      </article>
    </div> : <p className="memory-empty">{people.length ? '没有找到相关往事。' : '尚未留下角色记忆。与角色相遇后，羁绊与相处片段会在这里显示。'}</p>}
  </>
}
