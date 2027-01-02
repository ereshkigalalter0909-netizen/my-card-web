import { liveQuery } from 'dexie'
import { ChevronRight, Trash2, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CloudThunderFrame } from './ImperialMotifs'
import type { ChatSession } from './sillytavern/chat'
import { currentChatId, db, deleteChat, listChats, loadChat, slotIds, type ChatSummary } from './sillytavern/database'

type Props = {
  onBack: () => void
  onNew: () => void
  onResume: (chat: ChatSession) => void
}

export function SavePicker({ onBack, onNew, onResume }: Props) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [sessions, setSessions] = useState<ChatSummary[]>()
  const [last, setLast] = useState(currentChatId)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [pending, setPending] = useState<ChatSummary | null>(null)

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    const sub = liveQuery(async () => ({
      entries: await listChats(),
      active: (await db.settings.get('activeChatId'))?.value,
    })).subscribe({
      next: ({ entries, active }) => {
        setSessions(entries)
        setPending(item => item && entries.some(row => row.id === item.id && row.updatedAt === item.updatedAt) ? item : null)
        const current = currentChatId()
        setLast(entries.some(item => item.id === current) ? current : typeof active === 'string' ? active : null)
      },
      error: () => setError('无法读取本地存档，请检查浏览器存储权限后重试。'),
    })
    return () => {
      sub.unsubscribe()
      element.close()
    }
  }, [])

  async function resume(id: string) {
    setBusy(true)
    setError('')
    try {
      onResume(await loadChat(id))
    } catch {
      setError('读取失败，请检查存档是否仍在或稍后重试。')
      setBusy(false)
    }
  }

  async function remove(item: ChatSummary) {
    setBusy(true)
    setError('')
    try {
      await deleteChat(item)
    } catch {
      setError('删除失败，请确认存档是否已变更或检查浏览器存储权限。')
    } finally {
      setPending(null)
      setBusy(false)
    }
  }

  return <dialog ref={dialog} className="save-picker" aria-labelledby="save-title"
    onCancel={event => { event.preventDefault(); if (!busy) { if (pending) setPending(null); else onBack() } }}>
    <CloudThunderFrame />
    <header>
      <h2 id="save-title">继续仙途</h2>
      <button aria-label="返回登录" data-sound="back" disabled={busy} onClick={onBack}><X size={20}/></button>
    </header>
    {error && <p role="alert">{error}</p>}
    {!sessions && !error && <p role="status">正在读取本地存档…</p>}
    {sessions?.length === 0 && <div className="save-empty">
      <p>此浏览器暂无存档</p>
      <button className="entry-submit" onClick={onNew}>重新入世</button>
    </div>}
    {!!sessions?.length && <div className="save-list" aria-label="本地存档" role="region" aria-busy={busy}>
      {sessions.map(item => {
        const slot = slotIds.indexOf(item.id)
        return <div className="save-row" key={item.id}>
          <button className="save-resume" disabled={busy || !!pending} data-sound="enter" onClick={() => resume(item.id)}>
          <span className="save-meta">
            <span>{slot >= 0 ? '存档 ' + (slot + 1) : item.branch ? '分支' : '自动存档'}{item.id === last && ' · 上次游玩'}</span>
            <time>{new Date(item.updatedAt).toLocaleString('zh-CN', { hour12: false })}</time>
          </span>
          <strong>{item.name}</strong>
          <span>{item.player} · {item.difficulty ?? '未知难度'} · 第 {item.floors} 层</span>
          {item.action && <span className="save-action">上次行动 · {item.action}</span>}
          <span className="save-preview">{item.preview || '暂无剧情摘要'}</span>
          <ChevronRight size={18} aria-hidden="true" />
          </button>
          {pending?.id === item.id ? <div className="save-confirm">
            <span>永久删除此存档？其他存档和分支将保留。</span>
            <button disabled={busy} onClick={() => setPending(null)}>取消</button>
            <button className="save-danger" disabled={busy} onClick={() => remove(pending)}>确认删除</button>
          </div> : <button className="save-danger" disabled={busy || !!pending}
            aria-label={'删除存档 · ' + item.name + ' · ' + item.player}
            onClick={() => { setError(''); setPending(item) }}><Trash2 size={15}/>删除</button>}
        </div>
      })}
    </div>}
  </dialog>
}
