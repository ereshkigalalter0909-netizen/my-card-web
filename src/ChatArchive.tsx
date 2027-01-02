import { liveQuery } from 'dexie'
import { useEffect, useRef, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { defaultPresets, type Presets } from './session'
import { branchChat, truncateChatAt, type ChatSession } from './sillytavern/chat'
import { deleteChat, exportBackupJSON, importAllData, listChats, listSlots, loadChat, parseBackup, presetId, protectStorage, slotIds, writeSlot, type ChatSummary } from './sillytavern/database'

interface ArchiveProps {
  chat: ChatSession
  busy: boolean
  preview: number | null
  onPreview: (position: number) => void
  ask: (text: string, run: () => void) => void
  store: (work: () => Promise<void>) => Promise<void>
  notify: (message: string) => void
  commit: (next: ChatSession, message: string, keepSource?: boolean) => Promise<void>
  onLoad: (next: ChatSession) => void
  onRestore: (next: ChatSession | undefined, presets: Presets) => void
}

export function ChatArchive({ chat, busy, preview, onPreview, ask, store, notify, commit, onLoad, onRestore }: ArchiveProps) {
  const [sessions, setSessions] = useState<ChatSummary[]>()
  const [slots, setSlots] = useState<(ChatSummary | undefined)[]>()
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [protectedStorage, setProtectedStorage] = useState<boolean>()
  const others = sessions?.filter(item => item.id !== chat.id && !slotIds.includes(item.id))
  const file = useRef<HTMLInputElement>(null)
  const previewBox = useRef<HTMLDivElement>(null)
  const selected = preview === null ? null : chat.messages[preview]
  const stats = selected?.variablesAfter.stats
  useEffect(() => {
    previewBox.current?.scrollIntoView({ block: 'nearest' })
  }, [preview])
  useEffect(() => {
    void protectStorage().then(setProtectedStorage)
    const error = () => setFailed(true)
    const checkpoints = liveQuery(() => listSlots()).subscribe({ next: setSlots, error })
    const sessions = liveQuery(() => listChats()).subscribe({ next: setSessions, error })
    return () => {
      checkpoints.unsubscribe()
      sessions.unsubscribe()
    }
  }, [attempt])

  function retry() {
    setFailed(false)
    setAttempt(n => n + 1)
  }

  function save(id: string, confirmed?: ChatSummary) {
    void store(async () => {
      const old = await writeSlot(chat, id, confirmed)
      if (old) {
        ask('此槽已有「' + old.name + '」第 ' + old.floors + ' 层。将旧进度保留在其他会话中，写入当前进度？', () => save(id, old))
        return
      }
      if (failed) retry()
      notify('存档已写入此浏览器。')
    })
  }

  function download() {
    void store(async () => {
      const json = await exportBackupJSON(undefined, chat)
      const link = document.createElement('a')
      link.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }))
      link.download = '苍玄界-' + Date.now() + '.json'
      link.click()
      window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
    })
  }

  function load(id: string) {
    void store(async () => {
      onLoad(await loadChat(id))
      notify(slotIds.includes(id) ? '存档已读取。' : '已切换会话。')
    })
  }

  function restore(file: File) {
    void store(async () => {
      const backup = parseBackup(await file.text())
      const active = backup.settings.find(item => item.key === 'activeChatId')?.value
      const current = backup.chats.find(item => item.id === active && !slotIds.includes(item.id))
      const config = backup.presets.find(item => item.id === presetId)?.config ?? defaultPresets
      ask('此备份包含 ' + backup.chats.length + ' 份会话和存档。恢复将替换世界书、预设和设置。本地会话和存档会保留，冲突的旧进度另存为「恢复前」副本。确定继续？', () => {
        void store(async () => {
          await importAllData(backup)
          onRestore(current, config)
        })
      })
    })
  }

  return <>
    <div className="slot">
      <div><strong>全量备份</strong><small>JSON 文件</small></div>
      <button id="btn-export-backup" disabled={busy} onClick={download}>导出</button>
      <button id="btn-import-backup" disabled={busy} onClick={() => file.current?.click()}>恢复</button>
      <input ref={file} id="input-restore-backup" type="file" accept=".json,application/json" hidden onChange={event => {
        const input = event.currentTarget
        const chosen = input.files?.[0]
        input.value = ''
        if (chosen) restore(chosen)
      }} />
    </div>
    <h3 className="subhead">浏览器本地存档</h3>
    <p className="muted" role="status">
      {protectedStorage === undefined ? '正在检查本地存储…' : protectedStorage
        ? '已启用持久存储。清除网站数据仍会删除存档，请定期导出备份。'
        : '本地存档不设期限，浏览器仍可能回收空间。请定期导出备份。'}
    </p>
    {failed && <p role="alert">部分存档列表读取失败。<button onClick={retry}>重新读取</button></p>}
    {slotIds.map((id, index) => {
      const slot = slots?.[index]
      const detail = !slots ? failed ? '未读取' : '读取中…' : '可保存当前进度'
      return <div className="slot" key={id}>
        <div><strong>存档 {index + 1}</strong><small>{slot ? slot.name + ' · ' + slot.floors + ' 层' : detail}</small></div>
        <button id={`btn-save-${index}`} disabled={busy} onClick={() => save(id)}>保存</button>
        <button id={`btn-load-${index}`} disabled={busy || !slot} onClick={() => ask('读取此存档并另起会话？', () => load(id))}>读取</button>
        <button id={`btn-delete-save-${index}`} disabled={busy || !slot} onClick={() => slot && ask('永久清除此存档槽？', () => store(async () => {
          await deleteChat(slot)
          notify('存档槽已清除。')
        }))}>清除</button>
      </div>
    })}
    <h3 className="subhead">楼层与分支</h3>
    <p className="muted">{chat.name} · 共 {chat.messages.length} 层</p>
    {selected && stats && preview !== null && <div className="preview floor-preview" ref={previewBox}>
      <strong>第 {preview + 1} 层 · {selected.parsed.title}</strong>
      <p>{selected.parsed.maintext}</p>
      <p>生命 {stats.health} · 灵力 {stats.spirit} · 修为 {stats.progress} · 源点 {stats.points}</p>
      <div className="modal-actions">
        <button id="btn-resume-snapshot" disabled={busy} onClick={() => ask('保留到第 ' + (preview + 1) + ' 层，恢复该层变量并删除本会话此后的进度？', () =>
          commit(truncateChatAt(chat, preview), '已截断并恢复楼层快照。'))}>截断重来</button>
        <button id="btn-branch-snapshot" className="primary" disabled={busy} onClick={() =>
          commit(branchChat(chat, preview), '已进入新分支，原会话已保留。', true)}>另开分支</button>
      </div>
    </div>}
    {chat.messages.map(({ id, parsed }, index) => <button id={`btn-archive-turn-${id}`} className="resource-link" key={id}
      aria-pressed={preview === index} onClick={() => onPreview(index)}>
      <span>第 {index + 1} 层 · {parsed.title}</span><ArrowRight size={15} />
    </button>)}
    {!!others?.length && <h3 className="subhead">其他会话与分支</h3>}
    {others?.map(item =>
      <button key={item.id} disabled={busy} className="resource-link" onClick={() => load(item.id)}>
        <span>{item.name} · {item.floors} 层<small>　{new Date(item.updatedAt).toLocaleString()}</small></span>
        <ArrowRight size={15} />
      </button>)}
  </>
}
