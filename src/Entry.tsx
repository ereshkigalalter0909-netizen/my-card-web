import { OpeningPage, type Start } from './OpeningPage'
import { rememberChat } from './sillytavern/database'
import { SavePicker } from './SavePicker'
import type { ChatSession } from './sillytavern/chat'
import { lazy, Suspense, useEffect, useState } from 'react'
import { loadScene, startArtworkWarmup } from './artwork'
import { validScene } from './environment'
import { sceneFiles } from './scene-files'
import { IdentityWizard } from './IdentityWizard'
import { validIdentity, type Identity } from './identity'
import App from './App'
import { EntryFrame } from './EntryFrame'
import { CloudThunderFrame } from './ImperialMotifs'
import { useInkTransition } from './useInkTransition'

import { Forge } from './Forge'
import { Systems } from './Systems'
import { freshBuild } from './creation'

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
  const [screen, setScreen] = useState<'menu' | 'difficulty' | 'forge' | 'saves' | 'name' | 'opening' | 'author'>('menu')
  const [start, setStart] = useState<(Start & { resume?: ChatSession }) | null>(null)
  const [name, setName] = useState(entryName)
  const [identity, setIdentity] = useState<Identity>()
  const [mode,setMode]=useState<Start['mode']>('困难')
  const [diy,setDiy]=useState(false)
  const [build,setBuild]=useState(freshBuild)
  const [overview,setOverview]=useState(false)
  const entered = screen === 'opening' && validIdentity(identity)
  useEffect(startArtworkWarmup, [])

  if (admin && screen === 'author') return <Suspense fallback={<p>正在打开世界书…</p>}>
    <WorldEditor onBack={() => setScreen('menu')} />
  </Suspense>
  if (start) return <App {...start} identity={identity} name={name.trim()} onReturnMenu={() => transition(() => {
    setScreen('menu')
    setStart(null)
  })} onChooseOpening={current => {
    setIdentity(validIdentity(current.identity) ? current.identity : undefined)
    setName(current.identity?.name ?? current.variables.state.用户面板.姓名)
    setMode(current.variables.difficulty)
    setDiy(!!current.identity?.build)
    setBuild(current.identity?.build??freshBuild())
    rememberChat(null)
    setScreen(validIdentity(current.identity) ? 'opening' : 'difficulty')
    setStart(null)
  }} />
  function newGame() {
    setIdentity(undefined)
    setMode('困难')
    setBuild(freshBuild())
    setDiy(false)
    setScreen('difficulty')
  }
  return <EntryFrame entered={entered}>
    {entered ? <OpeningPage mode={mode} name={identity.name} onEnter={choice => transition(() => setStart(choice))} onBack={() => setScreen('name')} /> : <>
      {overview ? <Systems back={()=>setOverview(false)} /> : screen==='difficulty'||screen==='forge' ?
        <Forge mode={mode} setMode={setMode} b={build} change={setBuild} editing={screen==='forge'} overview={()=>setOverview(true)}
          back={()=>setScreen(screen==='forge'?'difficulty':'menu')} next={custom=>{
            setDiy(custom)
            setScreen(custom&&screen!=='forge'?'forge':'name')
          }}/> : screen === 'name' || screen === 'opening' ? <IdentityWizard name={name} initial={identity} onBack={() => setScreen(diy?'forge':'difficulty')} onDone={profile => {
        setName(profile.name)
        setIdentity({...profile,build:diy?build:undefined})
        try { sessionStorage.setItem(sessionKey, profile.name) } catch { /* Storage is optional. */ }
        window.scrollTo(0, 0)
        setScreen('opening')
      }} /> : <nav className="entry-menu" aria-label="仙途">
        <button id="btn-continue-game" data-sound="open" aria-haspopup="dialog" onClick={() => setScreen('saves')}><CloudThunderFrame />继续仙途</button>
        <button id="btn-new-game" data-sound="open" onClick={newGame}><CloudThunderFrame />重新入世</button>
        <button onClick={()=>setOverview(true)}><CloudThunderFrame />系统总览</button>
        {admin && <button data-sound="open" onClick={() => setScreen('author')}><CloudThunderFrame />世界书管理</button>}
      </nav>}
      {!overview && screen === 'menu' && <form className="discord-account" action="/api/auth/logout" method="post">
        <span>Discord · {account}</span><button data-sound="back" type="submit">退出登录</button>
      </form>}
      {screen === 'saves' && <SavePicker onBack={() => setScreen('menu')} onNew={newGame} onResume={chat => {
        const scene = chat.variables.cardData?.当前环境
        if (validScene(scene)) void loadScene(sceneFiles[scene]).catch(() => undefined)
        transition(() => {
          setIdentity(chat.identity)
          setName(chat.identity?.name ?? chat.variables.state.用户面板.姓名)
          setStart({ start: chat.variables.opening, mode: chat.variables.difficulty, resume: chat })
        })
      }} />}
    </>}
  </EntryFrame>
}
