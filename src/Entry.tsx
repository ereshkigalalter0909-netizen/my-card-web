import { OpeningPage, type Start } from './OpeningPage'
import { rememberChat } from './sillytavern/database'
import { SavePicker } from './SavePicker'
import type { ChatSession } from './sillytavern/chat'
import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { loadScene, startArtworkWarmup } from './artwork'
import { validScene } from './environment'
import { sceneFiles } from './scene-files'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import App from './App'
import { EntryFrame } from './EntryFrame'
import { useInkTransition } from './useInkTransition'

const sessionKey = 'zhutian-entry-name'
const WorldEditor = lazy(() => import('./WorldEditor'))

function entryName() {
  try {
    return sessionStorage.getItem(sessionKey)?.trim() ?? ''
  } catch {
    return ''
  }
}

export default function Entry({ account, admin }: { account: string; admin: boolean }) {
  const transition = useInkTransition()
  const [screen, setScreen] = useState<'menu' | 'saves' | 'name' | 'opening' | 'author'>('menu')
  const entered = screen === 'opening'
  const [start, setStart] = useState<(Start & { resume?: ChatSession }) | null>(null)
  const [name, setName] = useState(entryName)
  const [nameError, setNameError] = useState(false)
  const nameInput = useRef<HTMLInputElement>(null)
  useEffect(startArtworkWarmup, [])

  if (admin && screen === 'author') return <Suspense fallback={<p>正在打开世界书…</p>}>
    <WorldEditor onBack={() => setScreen('menu')} />
  </Suspense>
  if (start) return <App {...start} name={name.trim()} onReturnMenu={() => transition(() => {
    setScreen('menu')
    setStart(null)
  })} onChooseOpening={() => {
    rememberChat(null)
    setScreen('opening')
    setStart(null)
  }} />
  function newGame() {
    setNameError(false)
    setScreen('name')
  }
  return <EntryFrame entered={entered}>
    {entered ? <OpeningPage name={name.trim()} onEnter={choice => transition(() => setStart(choice))} onBack={() => setScreen('menu')} /> : <>
      {screen === 'name' ? <form className="entry-form" onSubmit={event => {
        event.preventDefault()
        const trimmedName = name.trim()
        if (!trimmedName) {
          setNameError(true)
          nameInput.current?.focus()
          return
        }
        try {
          sessionStorage.setItem(sessionKey, trimmedName)
        } catch {
          // Enter the game even if the browser disables session storage.
        }
        window.scrollTo({ top: 0, behavior: 'instant' })
        setScreen('opening')
      }}>
        <label htmlFor="input-entry-name">行旅名号</label>
        <input
          ref={nameInput}
          autoFocus
          id="input-entry-name"
          value={name}
          maxLength={24}
          autoComplete="nickname"
          placeholder="输入名号"
          aria-invalid={nameError || undefined}
          aria-describedby={nameError ? 'entry-name-error' : undefined}
          onChange={event => { setName(event.target.value); setNameError(false) }}
        />
        {nameError && <p id="entry-name-error" role="alert">请填写行旅名号。</p>}
        <div className="entry-actions">
          <button className="entry-back" type="button" data-sound="back" onClick={() => setScreen('menu')}><ArrowLeft size={16}/> 返回</button>
          <button id="btn-enter-game" className="entry-submit" type="submit">选择开局 <ArrowRight size={17} aria-hidden="true" /></button>
        </div>
      </form> : <nav className="entry-menu" aria-label="仙途">
        <button id="btn-continue-game" data-sound="open" aria-haspopup="dialog" onClick={() => setScreen('saves')}>继续仙途</button>
        <button id="btn-new-game" data-sound="open" onClick={newGame}>重新入世</button>
        {admin && <button data-sound="open" onClick={() => setScreen('author')}>世界书管理</button>}
      </nav>}
      {screen === 'menu' && <form className="discord-account" action="/api/auth/logout" method="post">
        <span>Discord · {account}</span><button data-sound="back" type="submit">退出登录</button>
      </form>}
      {screen === 'saves' && <SavePicker onBack={() => setScreen('menu')} onNew={newGame} onResume={chat => {
        const scene = chat.variables.cardData?.当前环境
        if (validScene(scene)) void loadScene(sceneFiles[scene]).catch(() => undefined)
        transition(() => {
          setName(chat.variables.state.用户面板.姓名)
          setStart({ start: chat.variables.opening, mode: chat.variables.difficulty, resume: chat })
        })
      }} />}
    </>}
  </EntryFrame>
}
