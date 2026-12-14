import { readReplacement } from './world-import'
import { maxBytes } from '../server/world-entries.ts'
import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Check, Copy, Download, Upload, History, Plus, Save, Search, Send, Trash2 } from 'lucide-react'
import { CangxuanBrandSeal, CloudThunderFrame } from './ImperialMotifs'
import { card, cardBookId } from './card/state'
import { exportLorebook } from './sillytavern/importer'
import { PortraitFields, TriggerFields, WorldPreview, type Row } from './WorldTools'
import './world-editor.css'

type Version = { version: number; revision: string; updated: number; author: string; note: string; count: number }
type Source = { entries: Row[]; versions: Version[] }
const tabs = ['触发规则','角色立绘','测试预览','版本记录']
const describe = (e: Row) => e.disable ? '禁用' : e.constant ? '常驻' : '关键词'
const title = (e: Row) => e.comment || '未命名条目 #' + e.uid

async function request<T>(path = '', body?: File | object): Promise<T> {
  const response = await fetch('/api/author' + path, {
    cache: 'no-store', method: body ? 'POST' : 'GET',
    headers: body instanceof File ? undefined : { 'Content-Type': 'application/json' },
    body: body instanceof File ? body : JSON.stringify(body),
  })
  if (response.status === 401 || response.status === 403) throw Error('需重新登录管理员账号。')
  if (!response.ok) throw Error((await response.json().catch(() => null))?.error || '请求失败，请稍后重试。')
  return response.json()
}

function download(entries: Row[]) {
  const data = exportLorebook({ id: cardBookId, name: card.bookName, entries, updatedAt: Date.now() })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  link.download = card.bookName + '-草稿.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

export default function WorldEditor({ onBack }: { onBack: () => void }) {
  const [source, setSource] = useState<Source>()
  const [message, setMessage] = useState('')
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    let active = true
    request<Source>().then(result => { if (active) setSource(result) })
      .catch(error => { if (active) setMessage(error.message) })
    return () => { active = false }
  }, [retry])
  if (!source) return <main className="we we-loading"><p role="status">{message || '正在打开世界书…'}</p>
    {message && <button onClick={() => { setMessage(''); setRetry(retry + 1) }}>重新加载</button>}
    <button onClick={onBack}>返回主菜单</button></main>
  return <Editor source={source} onBack={onBack}/>
}

function Editor({ source, onBack }: { source: Source; onBack: () => void }) {
  const [entries, setEntries] = useState(source.entries)
  const [versions, setVersions] = useState(source.versions)
  const [note, setNote] = useState(versions[0].version === -1 ? versions[0].note : '')
  const [selected, select] = useState(() => (entries.find(e => !e.disable && e.content && e.content.length < 2000) ?? entries[0]).uid)
  const [tab, setTab] = useState(0)
  const [folder, setFolder] = useState('*')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [dirty, setDirty] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const picker = useRef<HTMLInputElement>(null)
  const confirmImport = useRef<HTMLDialogElement>(null)
  const [pending, setPending] = useState<ReturnType<typeof readReplacement> & {filename:string}>()
  const list = useRef<HTMLDivElement>(null)
  const row = entries.find(e => e.uid === selected) ?? entries[0]
  const releases = versions.filter(v => v.version >= 0)
  const live = releases[0]
  const folders = [...new Set(entries.map(e => e.folder?.trim() || '').filter(Boolean))].sort()
  const visible = entries.filter(e => (folder === '*' || (e.folder?.trim() || '') === folder) && (!filter || describe(e) === filter) &&
    (!query.trim() || [e.comment, ...e.key, e.content, e.character, e.uid].join(' ').toLowerCase().includes(query.trim().toLowerCase())))
  useEffect(() => {
    if (!dirty) return
    function warn(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = true }
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [dirty])

  function resetFilters() {
    setFolder('*'); setFilter(''); setQuery('')
    list.current?.scrollTo(0, 0)
  }
  function change(next: Row[]) {
    setEntries(next); setDirty(true); setError(''); setMessage('')
  }
  function patch(value: Partial<Row>) {
    change(entries.map(entry => entry === row ? { ...entry, ...value } : entry))
  }
  function add(copy: boolean) {
    const uid = Math.max(...entries.map(e => e.uid)) + 1
    const next: Row = copy ? { ...row, uid, comment: title(row) + ' · 副本', portrait: undefined, disable: true } :
      { uid, comment: '新条目', folder: folder === '*' ? '' : folder, key: [], keysecondary: [], content: '',
        constant: false, disable: false, selective: true, selectiveLogic: 0, order: 100, position: 0 }
    change([next, ...entries]); select(uid); resetFilters(); setTab(0)
  }
  function remove() {
    if (!window.confirm('从草稿中删除「' + title(row) + '」？发布前不会影响玩家。')) return
    const next = entries.filter(e => e !== row)
    change(next); select((visible.find(e => e !== row) ?? next[0]).uid)
  }
  function renameFolder() {
    const name = window.prompt('输入新文件夹名称，留空将所有条目移至未分类。', folder)?.trim()
    if (name === undefined || name === folder || name === '*' || name.length > 80) return
    if ((!name || folders.includes(name)) && !window.confirm(name ? '合并到同名文件夹？' : '移除文件夹并保留全部条目？')) return
    change(entries.map(e => e.folder?.trim() === folder ? { ...e, folder: name } : e))
    setFolder(name)
  }

  async function perform(action: () => Promise<void>) {
    if (busy) return
    setBusy(true); setError(''); setMessage('')
    try { await action() }
    catch (reason) { setError(reason instanceof Error ? reason.message : '操作失败。') }
    finally { setBusy(false) }
  }
  function store(publish: boolean) {
    if (publish) {
      const notice = releases.length >= 5 ? '\n发布成功后将删除最早的版本 V' + releases.at(-1)!.version + '。' : ''
      if (!window.confirm('将当前 ' + entries.length + ' 条记录发布为 V' + (live.version + 1) + '？使用内置世界书的玩家下次生成时生效。' + notice)) return
    }
    void perform(async () => {
      const result = await request<Version[]>(publish ? '/publish' : '/draft', { entries, note, revision: versions[0].revision })
      setVersions(result); setDirty(false)
      if (publish) setNote('')
      setMessage(publish ? '已发布 V' + result[0].version : '草稿已保存，玩家仍使用 V' + live.version)
    })
  }
  function restore(version: number) {
    if (!window.confirm('将 V' + version + ' 载入编辑器？未保存的修改会丢失，发布后才会切换玩家版本。')) return
    void perform(async () => {
      const next = await request<Row[]>('/version/' + version)
      change(next); select(next[0].uid); resetFilters(); setNote('恢复自 V' + version)
      setMessage('已载入 V' + version + '，请核对后发布。')
    })
  }
  function importFile(file: File) {
    void perform(async () => {
      if (file.size > maxBytes) throw Error('世界书文件不能超过 12 MB。')
      const preview = readReplacement(await file.text(), entries)
      setPending({...preview, filename:file.name})
      confirmImport.current?.showModal()
    })
  }
  function replaceEntries() {
    if (!pending) return
    const {next,added,changed,filename} = pending
    change(next)
    select((added[0] ?? changed[0] ?? next[0]).uid)
    resetFilters()
    setTab(0)
    setNote(('导入替换 · ' + filename).slice(0,120))
    setMessage('已载入 ' + next.length + ' 条，尚未保存。核对后可保存草稿或发布。')
    confirmImport.current?.close()
  }
  function upload(file: File) {
    void perform(async () => {
      if (file.size > 12 * 1024 * 1024) throw Error('图片不能超过 12 MB。')
      const image = await createImageBitmap(file).catch(() => null)
      if (!image) throw Error('无法读取图片。')
      image.close()
      const { hash } = await request<{ hash: string }>('/portrait', file)
      patch({ portrait: hash, character: row.character || row.key[0] || '' })
      setMessage('已上传，请核对绑定姓名并保存。')
    })
  }

  return <main className="we">
    <header className="we-header">
      <button disabled={busy} onClick={() => { if (!dirty || window.confirm('还有未保存的修改，确定离开？')) onBack() }}><ArrowLeft size={15}/>返回</button>
      <CangxuanBrandSeal/><div><h1>世界书管理</h1><small>{card.bookName} · 已发布 V{live.version}</small></div>
      <div className="we-actions">
        <input hidden type="file" accept=".json,application/json" ref={picker} onChange={e=>{
          const file = e.currentTarget.files?.[0]
          e.currentTarget.value = ''
          if (file) importFile(file)
        }}/>
        <button disabled={busy} onClick={()=>picker.current?.click()}><Upload size={15}/>导入替换</button>
        <button onClick={() => download(entries)}><Download size={15}/>导出</button>
        <button disabled={busy || !dirty} onClick={() => store(false)}><Save size={15}/>保存草稿</button>
        <button className="we-gold" disabled={busy || (!dirty && versions[0].version >= 0)} onClick={() => store(true)}><Send size={15}/>发布</button>
      </div>
    </header>
    <dialog className="we-import" ref={confirmImport} aria-labelledby="we-import-heading" onClose={()=>setPending(undefined)}>
      {pending && <>
        <h2 id="we-import-heading">替换整本世界书</h2>
        <p>{pending.filename}</p>
        <strong>当前 {entries.length} 条 → 导入后 {pending.next.length} 条</strong>
        <div className="we-changes">
          {([['新增',pending.added],['修改',pending.changed],['移除',pending.removed]] as const).map(([label,rows])=>
            <details key={label} open={rows.length > 0 && rows.length <= 5}>
              <summary>{label} {rows.length} 条</summary>
              {rows.map(e=><p key={e.uid}>#{e.uid}　{title(e)}</p>)}
            </details>)}
        </div>
        {dirty && <p className="we-warning">当前有未保存的修改，替换后会丢失。建议先导出备份。</p>}
        <p>按条目编号比对。确认后仅替换编辑器内容，保存草稿或发布需另行操作。请只导入可信来源的脚本。</p>
        <div className="we-actions">
          <button onClick={()=>download(entries)}>导出当前备份</button>
          <button autoFocus onClick={()=>confirmImport.current?.close()}>取消</button>
          <button className="we-gold" onClick={replaceEntries}>确认替换</button>
        </div>
      </>}
    </dialog>
    <fieldset className="we-layout" disabled={busy}>
      <aside className="we-pane we-directory">
        <h2><BookOpen size={21}/>条目目录 <small>{visible.length} / {entries.length}</small><button onClick={() => add(false)}><Plus size={15}/>新增</button></h2>
        <div className="we-search"><Search size={15}/><input type="search" placeholder="搜索标题、关键词或正文" aria-label="搜索条目"
          value={query} onChange={e => setQuery(e.target.value)}/></div>
        <div className="we-filters"><select aria-label="筛选文件夹" value={folder} onChange={e => setFolder(e.target.value)}>
          <option value="*">全部文件夹</option><option value="">未分类</option>
          {folders.map(f => <option key={f}>{f}</option>)}
        </select><select aria-label="筛选状态" value={filter} onChange={e => setFilter(e.target.value)}>
          <option value="">全部状态</option><option>常驻</option><option>关键词</option><option>禁用</option>
        </select></div>
        {folder && folder !== '*' && <button onClick={renameFolder}>重命名或移除文件夹</button>}
        <div className="we-list" ref={list}>
          {visible.map(e => <button key={e.uid} aria-pressed={row === e} onClick={() => select(e.uid)}>
            <span>{title(e)}</span><small data-mode={describe(e)}>{describe(e)}</small></button>)}
          {!visible.length && <button onClick={resetFilters}>没有匹配条目，清除筛选</button>}
        </div>
      </aside>
      <section className="we-pane we-writing">
        <CloudThunderFrame/>
        <div className="we-row"><h2>条目编辑 <small>#{row.uid}</small></h2>
          <button onClick={() => add(true)}><Copy size={14}/>复制</button>
          <button disabled={entries.length <= 1} onClick={remove}><Trash2 size={14}/>删除</button></div>
        <label>条目标题<input className="we-title" value={row.comment} onChange={e => patch({ comment: e.target.value })}/></label>
        <div className="we-row">
          <label>所属文件夹<input list="we-folders" maxLength={80} placeholder="输入新名称或选择已有文件夹" value={row.folder ?? ''}
            onChange={e => { if (e.target.value.trim() !== '*') { patch({ folder: e.target.value }); setFolder('*') } }}/></label>
          <datalist id="we-folders">{folders.map(f => <option key={f} value={f}/>)}</datalist>
          <label className="we-enable"><input type="checkbox" checked={!row.disable} onChange={e => patch({ disable: !e.target.checked })}/>启用条目</label>
        </div>
        <label className="we-copy"><span>设定正文 <small>{row.content.length.toLocaleString()} 字符</small></span>
          <textarea key={row.uid} value={row.content} spellCheck={false} placeholder="在这里写下角色、地域或规则设定…" onChange={e => patch({ content: e.target.value })}/>
        </label>
        <label>版本说明<input value={note} maxLength={120} onChange={e => { setNote(e.target.value); setDirty(true); setMessage('') }} placeholder="选填，例如「新增南疆人物与立绘」"/></label>
      </section>
      <aside className="we-pane we-tools">
        <nav>{tabs.map((text,i) => <button key={text} aria-pressed={tab === i} onClick={() => setTab(i)}>{text}</button>)}</nav>
        <div className="we-scroll">
          {tab === 0 && <TriggerFields row={row} patch={patch}/>}
          {tab === 1 && <PortraitFields row={row} patch={patch} upload={upload}/>}
          {tab === 2 && <WorldPreview entries={entries} row={row} select={select}/>}
          {tab === 3 && <><p>仅保留最近 5 个版本，含当前发布版。载入旧版后重新发布会生成新版本，超出时自动删除最早的版本。共享草稿单独保存。</p>
            {releases.map(v => <article key={v.revision}>
              <h3><History size={15}/>V{v.version}{v === live && ' · 当前发布'} <small>{v.count} 条</small></h3>
              <small>{new Date(v.updated).toLocaleString()} · {v.author}</small><p>{v.note}</p>
              <button onClick={() => restore(v.version)}>载入此版本</button>
            </article>)}</>}
        </div>
      </aside>
    </fieldset>
    <footer role={error ? 'alert' : 'status'}>{!error && !dirty && <Check size={15}/>}
      {error || (busy ? '正在处理…' : message || (dirty ? '有未保存的修改' : versions[0].version < 0 ? '已打开共享草稿' : '已与发布版本同步'))}
    </footer>
  </main>
}
