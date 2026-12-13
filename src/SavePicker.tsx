import { liveQuery } from 'dexie'
import { ChevronRight, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { CloudThunderFrame } from './ImperialMotifs'
import type { ChatSession } from './sillytavern/chat'
import { currentChatId, db, listChats, loadChat, slotIds, type ChatSummary } from './sillytavern/database'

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

  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    const sub = liveQuery(async () => ({
      entries: await listChats(),
      active: currentChatId() ?? (await db.settings.get('activeChatId'))?.value,
    })).subscribe({
      next: ({ entries, active }) => {
        setSessions(entries)
        setLast(typeof active === 'string' ? active : null)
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

  return <dialog ref={dialog} className="save-picker" aria-labelledby="save-title"
    onCancel={event => { event.preventDefault(); if (!busy) onBack() }}>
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
        return <button key={item.id} disabled={busy} data-sound="enter" onClick={() => resume(item.id)}>
          <span className="save-meta">
            <span>{slot >= 0 ? '存档 ' + (slot + 1) : item.branch ? '分支' : '自动存档'}{item.id === last && ' · 上次游玩'}</span>
            <time>{new Date(item.updatedAt).toLocaleString('zh-CN', { hour12: false })}</time>
          </span>
          <strong>{item.name}</strong>
          <span>{item.player} · {item.difficulty} · 第 {item.floors} 层</span>
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      })}
    </div>}
  </dialog>
}
