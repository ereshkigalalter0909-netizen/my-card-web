import { restoreScenes } from './environment'
import { ContextMonitor } from './ContextMonitor'
import { initializeScene, loadPromptLibrary } from './sillytavern/library'
import { panelIntent } from './artwork'
import { MemoryPanel } from './MemoryPanel'
import { useSillytavern } from './hooks/useSillytavern'
import { waveBody, wavePassages } from './sillytavern/wave-body'
import { cardCatalog } from './card/state'
import { SoundToggle } from './SoundToggle'
import { FullscreenToggle } from './FullscreenToggle'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, Archive, BookOpen, Bug, ChevronDown, Compass, Feather, Flame, History, MapPin, RotateCcw, Send, Settings2, Sparkles, Sword, X, Zap } from 'lucide-react'
import { goods, openings, openingWorlds, panels } from './demoContent'
import { daoStates, defaultPresets, isRecord, type DifficultyLevel, type Stats } from './session'
import { clockFor, createCardChat, missingRollNotice, openingScene, truncateChatAt, updateLive, type ChatSession } from './sillytavern/chat'
import { db, presetId, rememberChat, saveChat } from './sillytavern/database'
import { PromptLibraryPanel } from './PromptLibraryPanel'
import { ReadingSettings } from './ReadingSettings'
import { useReading } from './useReading'
import { useStoryMusic } from './useStoryMusic'
import { ChatArchive } from './ChatArchive'
import { panelRows } from './systemContent'
import { bondedTreasureRow } from './catalog'
import { PanelSort } from './PanelSort'
import { HongchenLedger } from './HongchenLedger'
import { toggleCompanion } from './sillytavern/companions'
import { characterName, uniqueCharacterNames } from './sillytavern/character-panels'
import { sortedRows, type Sort } from './ledgerSort'
import { ItemDetail } from './ItemDetail'
import { PlayerPortrait } from './PlayerPortrait'
import { PlayerSheet } from './PlayerSheet'
import { PortraitContext, usePortraitState } from './usePortrait'
import { SceneBackdrop } from './SceneBackdrop'
import { ChroniclePanel } from './ChroniclePanel'
import { vitality } from './calendar'
import { localSeason, stones } from './chronicle'
import { MortalAtlas } from './MortalAtlas'
import { CharacterCodex } from './CharacterCodex'
import { CompanionTabs } from './CompanionTabs'
import { SceneCast } from './SceneCast'
import { SystemProfile } from './SystemProfile'
import { traits } from './training'
import { speed, spent } from './creation'
import { AlchemyRoom } from './AlchemyRoom'
import { batchSummary, planBatch, type Recipe } from './alchemy'
import './App.css'
import './imperial-preview.css'
import './reading-layout.css'
import './scene-backdrop.css'
import './tavern.css'
import './mobile-reading.css'
import { BrushStrokeDivider, CangxuanBrandSeal, CloudThunderFrame, FlyingSwordAccent, ImperialSealBadge, TaiXuAstrolabe, InkWashTab, WaveMountainBackdrop } from './ImperialMotifs'

type Overlay = 'archive' | 'presets' | 'shop' | 'detail' | 'confirm' | 'memory'
const clamp = (n: number, min = 0, max = 100) => Math.min(max, Math.max(min, n))
const drawPool = [
  { name: '回灵丹匣', description: '回灵丹 ×2', pills: 2, iron: 0, charms: 0 },
  { name: '寒铁料包', description: '青纹玄铁 ×1', pills: 0, iron: 1, charms: 0 },
  { name: '朱印封帖', description: '避厄朱印 ×1', pills: 0, iron: 0, charms: 1 },
]

function Meter({ label, value, max = 100, min = 0, tone }: { label: string; value: number; max?: number; min?: number; tone: string }) {
  return <div className={'meter ' + tone}>
    <div><span>{label}</span><strong>{value}<small> / {max}</small></strong></div>
    <progress aria-label={label} max={max - min} value={value - min} />
  </div>
}

function EntityReference({ id, name, summary, onOpen }: { id: string; name: string; summary: string; onOpen: () => void }) {
  return <span className="entity-reference">
    <button id={id} className="entity" aria-describedby={id + '-summary'} onClick={onOpen}>{name}</button>
    <span id={id + '-summary'} role="tooltip" className="entity-summary">{summary}</span>
  </span>
}

function PlayerMessage({ text }: { text: string }) {
  return <div className="player-message">
    <span><Feather size={13} aria-hidden="true" />你</span>
    <p>{text}</p>
  </div>
}

function SwordFlash() {
  return <div className="sword-flash" aria-hidden="true">
    {Array.from({ length: 8 }, (_, index) => <i key={index} style={{ left: `${20 + index * 8}%`, top: `${33 + (index * 17) % 28}%`, animationDelay: `${index * 17}ms` }} />)}
  </div>
}

function AwaitingStory({ receiving }: { receiving: boolean }) {
  const [elapsed, setElapsed] = useState(0)
  useEffect(() => {
    const start = Date.now()
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - start) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [])
  return <small className="awaiting-story">{receiving ? '正在推演，等待正文' : '等待模型响应'} · {elapsed} 秒</small>
}

function Thought({ text }: { text?: string }) {
  return text ? <details className="reasoning model-thought"><summary><Sparkles size={14} />思考过程<ChevronDown size={14} /></summary><p>{text}</p></details> : null
}

function StoryBody({ text, receiving }: { text: string; receiving?: boolean }) {
  const streaming = receiving !== undefined
  const { clock, weather, story } = waveBody(text, streaming)
  const passages = wavePassages(story).map(({ mind, text }, i) => {
    if (mind) return <details key={i} className="reasoning wave-mind">
      <summary>人物心声<ChevronDown size={14} /></summary>
      <p>{text.split(/\*\*([^*\n]+)\*\*/).map((part, n) => n % 2 ? <strong key={n}>{part}</strong> : part)}</p>
    </details>
    const prose = text.split(/^\*([^*\r\n]+)\*$/m).map((part, n) => n % 2 ? <em key={n}>{part}</em> : part)
    return streaming ? prose : <p key={i} className="reply-body">{prose}</p>
  })
  return <>
    {(clock || weather) && <details className="reasoning wave-forecast">
      <summary>天时与天气<ChevronDown size={14} /></summary>
      {clock && <p>{clock}</p>}
      {weather && <p>{weather}</p>}
    </details>}
    {streaming ? <div className="stream" aria-label="叙事正在生成">
      {passages.length ? passages : <AwaitingStory receiving={receiving || !!text} />}<span />
    </div> : passages}
  </>
}

function App({ start, mode, name, identity, resume, onChooseOpening, onReturnMenu }: {
  start: number; mode: DifficultyLevel; name: string; resume?: ChatSession; identity?: ChatSession["identity"]; onChooseOpening: (current: ChatSession) => void
  onReturnMenu: () => void
}) {
  const [chat, setChat] = useState(() => resume ? restoreScenes(resume) : createCardChat(start, mode, name, identity))
  const portraits = usePortraitState(chat)
  const reading = useReading()
  // Keep the previous score until the next floor is saved, even during a reroll.
  const music = useStoryMusic(chat)
  const openingChat = useRef<ChatSession | null>(resume ? null : chat)
  const [toast, setToast] = useState('')
  const { api, setApi, stream, generating, generate, stop } = useSillytavern(chat, commit, setToast)
  const variables = stream?.variables ?? chat.variables
  const { opening, difficulty, dao, stats, state } = variables
  const turns = chat.messages.filter(message => message.parsed.action !== null)
  const second = chat.messages[1]?.parsed.action === null ? chat.messages[1] : undefined
  const [draft, setDraft] = useState('')
  const firstScene = openingScene(chat)
  const openingOptions = stream ? [] : firstScene.options
  const [writing, setWriting] = useState(true)
  const busy = writing || !!stream
  const [atlasOpen, setAtlasOpen] = useState(false)
  const [codexOpen, setCodexOpen] = useState(false)
  const [insects, setInsects] = useState(false)
  const [panel, setPanel] = useState(0)
  const [systemPage, setSystemPage] = useState<'ledger' | 'profile' | 'alchemy'>('ledger')
  const [systemsOpen, setSystemsOpen] = useState(false)
  const [mobilePanel, setMobilePanel] = useState<'menu' | 'player' | 'cast' | 'more' | null>(null)

  const [overlay, setOverlay] = useState<Overlay | null>(null)
  const [detailSource, setDetailSource] = useState<Overlay | null>(null)
  const [detailOfferId, setDetailOfferId] = useState<string | null>(null)
  const [shopTab, setShopTab] = useState<'兑换' | '抽取'>('兑换')
  const [category, setCategory] = useState('全部')
  const [details, setDetails] = useState<readonly string[]>([])
  const [confirm, setConfirm] = useState<{ text: string; run: () => void; back: Overlay | null } | null>(null)
  const [preview, setPreview] = useState<number | null>(null)
  const [presets, setPresets] = useState(defaultPresets)
  const [panelSorts, setPanelSorts] = useState<Partial<Record<string, Sort>>>({})
  const [bagFilter, setBagFilter] = useState('全部')
  const dialog = useRef<HTMLDialogElement>(null)
  const restoreFocus = useRef<HTMLElement | null>(null)
  const transcript = useRef<HTMLDivElement>(null)
  const latestButton = useRef<HTMLButtonElement>(null)
  const conversationPosition = useRef<{ scroll: number; transcriptScroll: number; trigger: HTMLElement | null } | null>(null)
  const ledgerContent = useRef<HTMLElement>(null)
  const systemsTitle = useRef<HTMLHeadingElement>(null)
  const followTurn = useRef(!!resume && resume.messages.length > 1)
  const title = variables.cardData ? chat.messages[0].parsed.title : openings[opening][0]
  const catalog = variables.cardData && cardCatalog(variables.cardData)
  const world = openingWorlds[opening]
  const { 世界定位: location, 用户面板: player } = state
  const build=chat.identity?.build, attr=build&&variables.cardData?traits(build,variables.cardData):undefined
  const treasure = bondedTreasureRow(player.本命法宝, variables.cardData)
  const clock = clockFor(chat)
  const life = clock && vitality(clock, player.修为境界)
  const climate = clock && localSeason(clock, location)
  const season = climate && <span className="local-season" title={climate.hint}> · {climate.season === '常冬' ? '常冬' : climate.season + '季'}</span>
  const shop = state["MudShooter的小卖部"]
  const detailOffer = goods.find(good => good.id === detailOfferId)
  const showGu = panel === 3 && insects
  const active = showGu ? { key: 'gu', name: '蛊虫', icon: Bug, subtitle: '灵兽 · 已炼化的灵蛊及其功用' } : panels[panel]
  const currentSort = panelSorts[active.key]
  const showFlash = /天道骰|境界突破|已抽得/.test(toast)

  useLayoutEffect(() => {
    const content = ledgerContent.current
    if (!content) return
    content.scrollTop = 0
    content.querySelector('.ledger-entries')?.scrollTo(0, 0)
  }, [panel, showGu, bagFilter, currentSort])

  useEffect(() => {
    if (!mobilePanel) return
    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape' || document.querySelector('dialog[open]')) return
      setMobilePanel(null)
      document.querySelector<HTMLButtonElement>('.mobile-toggle[aria-expanded="true"]')?.focus({ preventScroll: true })
    }
    window.addEventListener('keydown', dismiss)
    return () => window.removeEventListener('keydown', dismiss)
  }, [mobilePanel])

  useLayoutEffect(() => {
    if (systemsOpen) {
      window.scrollTo({ top: 0, behavior: 'instant' })
      systemsTitle.current?.focus({ preventScroll: true })
    } else if (conversationPosition.current) {
      const { scroll, transcriptScroll, trigger } = conversationPosition.current
      conversationPosition.current = null
      window.scrollTo({ top: scroll, behavior: 'instant' })
      if (transcript.current) transcript.current.scrollTop = transcriptScroll
      trigger?.focus({ preventScroll: true })
    }
  }, [systemsOpen, systemPage])

  useEffect(() => {
    const element = dialog.current
    if (overlay && element && !element.open) {
      restoreFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      element.showModal()
    }
    if (overlay && element && !element.contains(document.activeElement)) {
      element.querySelector<HTMLElement>('#overlay-title')?.focus()
    }
    if (overlay === 'detail' && element) element.scrollTop = 0
    if (!overlay && element?.open) {
      element.close()
      restoreFocus.current?.focus()
    }
  }, [overlay])

  useEffect(() => {
    if (!toast) return
    const id = window.setTimeout(() => setToast(''), 3400)
    return () => window.clearTimeout(id)
  }, [toast])

  useLayoutEffect(() => {
    const log = transcript.current
    const button = latestButton.current
    if (systemsOpen || !log || !button) return
    // Some mobile keyboards only shrink the visual viewport, even with resizes-content.
    const viewport = window.visualViewport
    const game = log.closest<HTMLElement>('.game')
    const fitKeyboard = () => {
      if (viewport && viewport.scale === 1 && viewport.height < window.innerHeight - 80) {
        game?.style.setProperty('--visible-height', viewport.height + 'px')
      } else {
        game?.style.removeProperty('--visible-height')
      }
    }
    viewport?.addEventListener('resize', fitKeyboard)
    fitKeyboard()
    let previousHeight = log.clientHeight
    const update = () => {
      button.hidden = log.scrollHeight - log.scrollTop - log.clientHeight < 96
    }
    const resize = new ResizeObserver(() => {
      // Keep the last line in view when a keyboard reduces the reading area.
      if (log.clientHeight < previousHeight && log.scrollHeight - log.scrollTop <= previousHeight + 2) {
        log.scrollTop = log.scrollHeight
      }
      previousHeight = log.clientHeight
      update()
    })
    resize.observe(log)
    log.addEventListener('scroll', update)
    update()
    return () => {
      viewport?.removeEventListener('resize', fitKeyboard)
      game?.style.removeProperty('--visible-height')
      resize.disconnect()
      log.removeEventListener('scroll', update)
    }
  }, [systemsOpen, chat.id])

  useLayoutEffect(() => {
    const log = transcript.current
    if (log && followTurn.current) {
      if (log.scrollHeight > log.clientHeight) log.scrollTop = log.scrollHeight
      else if (stream && !stream.text) log.lastElementChild?.scrollIntoView({ block: 'nearest' })
    }
    if (!stream) followTurn.current = false
  }, [stream])

  useEffect(() => {
    let current = true
    const opening = openingChat.current
    db.presets.get(presetId).then(row => {
      if (current && row?.config) setPresets(row.config)
    }).catch(() => { if (current) setToast('暂时无法读取预设。') })

    // Persist the first floor as soon as the game mounts, independent of the world request.
    async function enter() {
      if (!current) return
      try {
        if (!opening) return
        await saveChat(opening)
      } catch {
        if (current) setToast('未能自动存档，请检查本地空间或存储权限，并导出备份。')
        return
      } finally {
        if (current) setWriting(false)
      }
      if (!current) return
      openingChat.current = null
      try {
        const scene = await initializeScene(opening, await loadPromptLibrary())
        if (!current || scene === opening) return
        // A late scene result must never recreate a deleted save or roll back a new floor.
        const updated = await db.chats.where('id').equals(opening.id)
          .filter(row => row.updatedAt === opening.updatedAt && row.messages.length === 1)
          .modify({ variables: scene.variables, messages: scene.messages })
        if (current && updated) setChat(previous => previous === opening ? scene : previous)
      } catch {
        // The saved opening already has a fallback background.
      }
    }
    void Promise.resolve().then(enter)
    return () => { current = false }
  }, [])

  async function store(work: () => Promise<void>) {
    setWriting(true)
    setOverlay(current => current === 'confirm' ? 'archive' : current)
    setConfirm(null)
    try {
      await work()
    } catch (error) {
      console.error(error)
      setOverlay('archive')
      setToast(error instanceof Error && error.name === 'QuotaExceededError'
        ? '浏览器存储空间不足，原存档已保留。请导出备份并腾出空间。'
        : '存档操作失败，未写入变更。请检查备份或浏览器存储权限和空间。')
    } finally {
      setWriting(false)
    }
  }

  function activate(next: ChatSession) {
    setMobilePanel(null)
    setChat(restoreScenes(next))
    if (systemPage === 'alchemy') setSystemsOpen(false)
    setDraft('')
    setPreview(null)
    setOverlay(null)
  }

  function commit(next: ChatSession, message: string, keepSource = false) {
    return store(async () => {
      await saveChat(next, keepSource ? chat : undefined)
      activate(next)
      setToast(message)
    })
  }

  function setStats(update: (old: Stats) => Stats) {
    const next = updateLive(chat, update(stats))
    return store(async () => {
      await saveChat(next)
      setChat(next)
    })
  }

  function play(index: number, instruction: string, replace = false) {
    if (busy || !instruction.trim() || (replace && !turns.length)) return
    if (!api) {
      setDraft(instruction)
      setOverlay('presets')
      return
    }
    followTurn.current = true
    void generate(instruction.trim(), index, replace)
  }

  function ask(text: string, run: () => void) {
    setConfirm({ text, run, back: overlay })
    setOverlay('confirm')
  }

  function returnToMenu() {
    if (!draft.trim()) return onReturnMenu()
    ask('返回主菜单后，未发送的行动将被清空。确定返回吗？', () => {
      setOverlay(null)
      onReturnMenu()
    })
  }

  function openSystemPage(page: typeof systemPage, trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null) {
    if (!systemsOpen) {
      const panelToggle = document.querySelector<HTMLButtonElement>('.mobile-toggle[aria-expanded="true"]')
      conversationPosition.current = {
        scroll: window.scrollY,
        transcriptScroll: transcript.current?.scrollTop ?? 0,
        trigger: trigger?.closest('.player-overview, .extra-systems') && panelToggle ? panelToggle : trigger,
      }
    }
    setMobilePanel(null)
    setSystemPage(page)
    setSystemsOpen(true)
  }

  function openSystems(index: number) {
    if (panels[index].key === 'atlas') return setAtlasOpen(true)
    setInsects(false)
    openSystemPage('ledger')
    setPanel(index)
  }

  function queueAlchemy(recipe?: Recipe) {
    if (busy) return
    if (recipe && !planBatch(chat.variables.cardData, recipe)) return setToast('药材不足或物品冲突，请重新配药。')
    const next = { ...chat, pendingAlchemy: recipe, updatedAt: Date.now() }
    void store(async () => {
      await saveChat(next)
      setChat(next)
      setSystemsOpen(false)
      setToast(recipe ? '已备好药材，随下次行动发送。' : '已撤下丹方，药材未消耗。')
    })
  }

  function rewind() {
    const latest = turns.at(-1)
    if (!latest) return
    ask('回退本层并恢复行动前的数值？', () => {
      const previous = truncateChatAt(chat, chat.messages.length - 2)
      void commit(previous, '已恢复上一楼层快照。')
    })
  }

  function showDetail(item: readonly string[], offerId: string | null = null) {
    setDetails(item)
    setDetailSource(overlay)
    setDetailOfferId(offerId)
    setOverlay('detail')
  }

  function showOffer(id: string) {
    const offer = shop.系统商城.find(item => item.id === id)
    if (offer) showDetail([offer.分类, offer.名称, offer.描述, offer.品阶], id)
  }

  function redeem(product: typeof goods[number]) {
    if (busy) return setToast('请等本轮叙事结束后再兑换。')
    if (product.id === 'art' && stats.learnedArt) return setToast('归息篇已习得。')
    if (stats.points < product.price) return setToast(`源点不足，还差 ${product.price - stats.points} 点。`)
    const returnTo = overlay === 'detail' ? detailSource : overlay
    ask(`消耗 ${product.price} 源点兑换「${product.name}」？`, () => {
      setStats(old => ({ ...old, points: old.points - product.price, pills: old.pills + (product.id === 'pill' ? 1 : 0), iron: old.iron + (product.id === 'iron' ? 1 : 0), charms: old.charms + (product.id === 'charm' ? 1 : 0), learnedArt: old.learnedArt || product.id === 'art', progress: clamp(old.progress + (product.id === 'art' ? 10 : 0)) }))
      setOverlay(returnTo)
      setToast(`兑换完成 · ${product.name} · 源点 −${product.price}`)
    })
  }

  function redeemSystemOffer(id: string) {
    const offer = goods.find(item => item.id === id)
    if (offer) redeem(offer)
  }

  function draw() {
    if (busy) return setToast('请等本轮叙事结束后再抽取。')
    if (stats.points < 20) return setToast('源点不足，抽取需 20 点。')
    const prize = drawPool[(stats.draws + opening) % drawPool.length]
    ask('消耗 20 源点抽取外门补给？', () => {
      setStats(old => ({ ...old, points: old.points - 20, pills: old.pills + prize.pills, iron: old.iron + prize.iron, charms: old.charms + prize.charms, draws: old.draws + 1 }))
      setOverlay('shop')
      setToast(`已抽得${prize.name} · ${prize.description} · 源点 −20`)
    })
  }

  function toggleCharacter(label: string) {
    const name = characterName(label)
    if (busy || !name) return
    const pins = uniqueCharacterNames(chat.pinnedCharacters)
    const pinnedCharacters = pins.includes(name) ? pins.filter(pin => pin !== name) : [...pins, name]
    const next = {...chat, pinnedCharacters, updatedAt: Date.now()}
    return store(async () => {
      await saveChat(next)
      setChat(next)
      setToast(pins.includes(name) ? '已取消标记 · ' + name : '已标记 · ' + name + '，每轮读取资料')
    })
  }

  function markCompanion(name: string) {
    if (busy || generating) return
    const next = toggleCompanion(chat, name)
    if (next === chat) {
      setToast('只能邀请仍在世的附近角色随行')
      return
    }
    return store(async () => {
      await saveChat(next)
      setChat(next)
      setToast((next.variables.companions?.includes(characterName(name)) ? '已设为随行 · ' : '已取消随行 · ') + name)
    })
  }

  function systemContent(surface: string) {
    const items = panelRows(state, catalog?.arts, treasure)[showGu ? 2 : panel]
    const filteredItems = panel !== 1 || bagFilter === '全部' ? items : items.filter(item => item[0] === bagFilter)
    const visibleItems = sortedRows(filteredItems, currentSort)
    const sortControls = <PanelSort panel={active.key} value={currentSort}
      onChange={sort => setPanelSorts(previous => ({ ...previous, [active.key]: sort }))} />
    const quantities = new Map([...player.背包.丹药, ...player.背包.材料, ...player.背包.红尘杂物].map(item => [item.名称, item.数量]))
    return <>
      <nav className="tab-list" aria-label="修仙系统">
        {panels.map(({ key, name, icon: Icon }, index) => <button key={key} id={`tab-${surface}-${key}`} className="ink-tab" {...panelIntent(key)} aria-pressed={panel === index} onClick={() => openSystems(index)}><InkWashTab /><Icon size={15} /><span className="ink-title">{name}</span></button>)}
      </nav>
      <section className="system-content" ref={ledgerContent} aria-label={active.name}>
        {active.key === 'player' ? <PlayerSheet key={opening} opening={opening} player={player} identity={chat.identity}
          attr={attr} life={life} /> : active.key === 'hongchen' ? <HongchenLedger chat={chat} sort={currentSort}
          busy={busy} onToggle={toggleCharacter} surface={surface} sortControls={sortControls} onInspect={showDetail} /> : <>
          {panel === 3 ? <CompanionTabs insects={insects} onChange={setInsects} subtitle={active.subtitle}
            beastCount={state.灵兽面板.length} guCount={state.蛊.length} /> :
            <div className="system-heading"><div><span className="eyebrow">{String(panel + 1).padStart(2, '0')} / 07</span><h3>{active.name}</h3><p>{panel === 5 ? shop.已激活系统 + ' · 天命与纪要' : active.subtitle}</p></div><active.icon size={36} strokeWidth={1} /></div>}
          <div className="ledger-tools">
            {sortControls}
            {panel === 1 && <div className="bag-actions">
              {variables.cardData && <strong>灵石 ×{stones(variables.cardData)}</strong>}
              {variables.cardData && <button className="resource-link" id="btn-bag-alchemy" disabled={busy} onClick={() => openSystemPage('alchemy')}><Flame size={16} />炼丹房<ArrowRight size={14} /></button>}
              <label className="filter">物品分类<select id={`select-${surface}-bag`} value={bagFilter} onChange={e => setBagFilter(e.target.value)}>{['全部', '丹药', '草药', '灵药', '材料', '本命法宝', '未装备法宝', '红尘杂物'].map(value => <option key={value}>{value}</option>)}</select></label>
            </div>}
          </div>
          <div className="ledger-entries" id={`scroll-${surface}-${active.key}`} tabIndex={0} role="region" aria-label={active.name + '列表'}>
            {panel === 5 && <div className="fate-panel"><p>{daoStates[dao]} · 气运 {player.气运}</p><button className="resource-link" id={`btn-${surface}-shop`} onClick={() => setOverlay('shop')}><span>系统商城 · {shop.系统点数} 源点</span><ArrowRight size={15} /></button></div>}
            <div className="system-items">{visibleItems.map(item => <button className="system-item" data-bonded={item[0] === '本命功法' || item[0] === '本命法宝' ? '' : undefined} key={item[0] + item[1]} id={`btn-${surface}-${active.key}-item-${items.indexOf(item)}`} onClick={() => showDetail(item)}>
              <InkWashTab />
              <span className="item-emblem"><active.icon size={17} strokeWidth={1.5} /></span>
              <span><small>{item[0]}</small><b className="ink-title">{item[1]}{panel === 1 && item[0] !== '本命法宝' && quantities.has(item[1]) && ` ×${quantities.get(item[1])}`}</b></span>
              <span className="item-grade">{item[3]}</span>
            </button>)}</div>
            {!visibleItems.length && <p className="muted">暂无相关记录。</p>}
            {panel === 5 && <section className="chronicle"><h3>近期纪要 · {state.剧情标记.近期纪要.length} / 8</h3><ol>{state.剧情标记.近期纪要.map((note, i) => <li key={i}>{note}</li>)}</ol><h3>大道编年史</h3><ol>{state.剧情标记.大道编年史.map(event => <li key={event.时间 + event.事件}><small>{event.时间}</small><p>{event.事件}</p></li>)}</ol></section>}
          </div>
        </>}
      </section>
    </>
  }

  function closeOverlay() {
    setOverlay(overlay === 'confirm' ? confirm?.back ?? null : overlay === 'detail' ? detailSource : null)
  }

  function mobileToggle(key: NonNullable<typeof mobilePanel>, label: string) {
    return <button type="button" className="mobile-toggle" aria-controls={'mobile-' + key}
      aria-expanded={mobilePanel === key} onClick={() => setMobilePanel(mobilePanel === key ? null : key)}>
      {label}<ChevronDown size={13} aria-hidden="true" />
    </button>
  }

  const systemButtons = panels.map(({ key, name }, index) => <button key={key} id={`btn-hanging-${key}`} className="ink-tab" {...panelIntent(key)} aria-current={systemPage === 'ledger' && panel === index ? 'true' : undefined} onClick={() => openSystems(index)}><InkWashTab /><small>0{index + 1}</small><span className="ink-title">{name}</span></button>)
  const overlayNames: Record<Overlay, string> = { memory: '记忆库', archive: '存档与楼层分支', presets: '天机预设', shop: 'MudShooter的小卖部', detail: details[1] ?? '详情', confirm: '请确认' }

  return <PortraitContext.Provider value={portraits}><div className="game" data-mobile-panel={mobilePanel} style={reading.style} data-dao={dao} data-view={systemsOpen ? 'systems' : 'narrative'}>
    <header className="topbar">
      <div className="brand"><CangxuanBrandSeal /><div><h1>诸天<span> · </span>苍玄界</h1><p><MapPin size={12} aria-hidden="true" /><span className="location-path">{location.当前界域}／{location.当前大域}／{location.当前区域}／</span>{location.当前场景}</p></div></div>
      <button type="button" className="jump-latest" ref={latestButton} hidden aria-label="回到最新" title="回到最新" onClick={() => {
        setMobilePanel(null)
        const log = transcript.current
        if (log) log.scrollTop = log.scrollHeight
      }}><ArrowDown size={16} /><span>回到最新</span></button>
      <div className="display-controls"><SoundToggle /><FullscreenToggle /></div>
      {mobileToggle('menu', '菜单')}
      <nav className="global-nav" id="mobile-menu" aria-label="全局操作" onClick={() => setMobilePanel(null)}>
        <button id="btn-open-memory" className="ink-tab" disabled={busy || generating} onClick={() => setOverlay('memory')}><InkWashTab /><BookOpen size={14}/><span className="ink-title">记忆库</span></button>
        <button id="btn-open-archive" className="ink-tab" onClick={() => { setPreview(null); setOverlay('archive') }}><InkWashTab /><Archive size={14} /><span className="ink-title">存档分支</span></button>
        <button id="btn-open-presets" className="ink-tab" onClick={() => setOverlay('presets')}><InkWashTab /><Settings2 size={14} /><span className="ink-title">天机预设</span></button>
        <button id="btn-return-menu" className="ink-tab" data-sound="back" onClick={returnToMenu}
          disabled={busy || generating} title={busy || generating ? '请等待生成和保存完成' : '继续仙途或重新入世'}>
          <InkWashTab /><ArrowLeft size={14} aria-hidden="true" /><span className="ink-title">返回主菜单</span>
        </button>
      </nav>
    </header>

    <div className="workspace">
      <div className="columns">
        <main className="narrative" hidden={systemsOpen}>
          <nav className="hanging-systems" aria-label="修仙图录与系统">
            {systemButtons.slice(0, 2)}
            {mobileToggle('player', '角色')}
            {mobileToggle('cast', '在场')}
            {mobileToggle('more', '更多')}
            <div className="extra-systems" id="mobile-more" onClick={() => setMobilePanel(null)}>
              {systemButtons.slice(2)}
              <button id="btn-hanging-codex" {...panelIntent('codex')} className="ink-tab" aria-haspopup="dialog" onClick={() => setCodexOpen(true)}>
                <InkWashTab /><small>08</small><span className="ink-title">图鉴</span>
              </button>
              <button id="btn-open-systems" {...panelIntent('profile')} className="ink-tab" aria-current={systemPage === 'profile' ? 'true' : undefined} onClick={() => openSystemPage('profile')}><InkWashTab /><small>09</small><span className="ink-title">修仙系统</span></button>
              {variables.cardData && <button id="btn-hanging-alchemy" {...panelIntent('alchemy')} className="ink-tab" disabled={busy}
                aria-current={systemPage === 'alchemy' ? 'true' : undefined} onClick={() => openSystemPage('alchemy')}>
                <InkWashTab /><small>10</small><span className="ink-title">炼丹</span>
              </button>}
            </div>
          </nav>
          <div className="scroll-body">
            <div className="player-overview" id="mobile-player">
              <div className="chapter chapter-brocade">
                <div className="chapter-copy">
                  <span className="eyebrow"><Compass size={14} /> {title} <span className="thin-divider" /> {location.当前大域}</span>
                  <h2 className="chapter-title">{location.当前场景}</h2>
                  <p className="mobile-region">{location.当前界域} · {location.当前区域}</p>
                  <p>{location.时间}{season} · {location.场景类型}</p>
                </div>
              </div>
            <aside className="status-bar" aria-label="御灵总览">
        <section className="desk-status-group desk-location">
          <h3>天时与地界</h3>
          <p>{location.时间}{season}</p><p>{location.当前界域} · {location.当前大域} · {location.当前区域}</p>
        </section>
        <div className="identity">
          {!(systemsOpen && systemPage === 'ledger' && active.key === 'player') &&
            <PlayerPortrait key={opening} opening={opening} name={player.姓名} />}
          <div>
            <div className="identity-name">{player.姓名} <span>{difficulty}</span></div>
            <small>{player.所属势力} · {player.修为境界}</small>
            {life && <dl className="identity-life">
              <div><dt>当前年龄</dt><dd>{life.age} 岁</dd></div>
              <div title={life.cap == null ? undefined : `寿元上限 ${life.cap} 年`}>
                <dt>{life.left == null ? '寿元' : '剩余寿元'}</dt>
                <dd>{life.left == null ? life.label : `${life.left} 年`}</dd>
              </div>
            </dl>}
          </div>
        </div>
        <div className="cultivation"><TaiXuAstrolabe value={stats.progress} /><Meter label="修炼进度" value={stats.progress} tone="gold" /></div>
        <button id="btn-status-bonded-treasure" disabled={!treasure} className="system-item status-bonded-treasure" onClick={() => treasure && showDetail(treasure)}>
          <InkWashTab />
          <span className="item-emblem"><Sword size={16} strokeWidth={1.5} aria-hidden="true" /></span>
          <span><small>本命法宝</small><b className="ink-title">{player.本命法宝}</b></span>
          <span className="item-grade">{treasure?.[3]}</span>
        </button>
        {build&&attr&&<details className="live-variables">
          <summary>{build.grade==='十绝体'?build.body:build.grade+'等天资'} · 修炼速度 ×{speed(build).toFixed(1)}</summary>
          <p>{Object.entries(attr).map(([name,n])=>name+' '+n).join(' · ')}</p>
          <p>天赋神通 · {build.talents.join('、')||'无'}　创建花费 {spent(build)} 点</p>
          <p>输入「闭关三年」等行动可指定时长。仅输入「修炼」时，按当前小境界基础耗时的 5% 向上取整。</p>
          {build.talents.includes('神秘小瓶')&&<p>神秘小瓶 · 灵液 {String((variables.cardData?.用户面板 as Record<string,unknown>)?.灵液滴数??0)} 滴，每 30 日凝一滴。输入「催熟 药材名」提升一株千年药龄。</p>}
        </details>}
        <details className="live-variables">
          <summary>角色变量 · 生命 {player.生命}/{attr?.体质 ?? player.生命上限 ?? 100} · 法力 {player.灵力}/{attr?.法力 ?? player.灵力上限 ?? 100}</summary>
          <pre>{JSON.stringify(variables.cardData ?? state, null, 2)}</pre>
        </details>
        {location.当前劫难 && <p className="calamity"><ImperialSealBadge text="凶劫" /><Flame size={15} /> 当前劫难 · {location.当前劫难}</p>}
        <section className="desk-status-group desk-inventory">
          <h3>储物栏</h3>
          <dl>{[...player.背包.丹药, ...player.背包.材料, ...player.背包.红尘杂物].slice(0, 2).map(item =>
            <div key={item.名称}><dt>{item.名称}</dt><dd>×{item.数量}</dd></div>)}
            <div><dt>源点</dt><dd>{shop.系统点数}</dd></div></dl>
          <button id="btn-status-inventory" className="resource-link" onClick={() => openSystems(1)}>查看储物栏 <ArrowRight size={14} /></button>
        </section>
      </aside>
            </div>
            <div className="reader"><SceneBackdrop environment={chat.variables.cardData?.当前环境} pending={writing && !chat.variables.cardData?.当前环境} /><CloudThunderFrame /><FlyingSwordAccent />{!overlay && showFlash && <SwordFlash key={toast} />}
            <div ref={transcript} className="story-scroll" role="region" aria-label="对话记录" tabIndex={0}
              onScroll={e => {
                const log = e.currentTarget
                if (stream) followTurn.current = log.scrollHeight - log.scrollTop - log.clientHeight < 64
              }}>
            <article className="story-turn">
              <div className="turn-meta"><span><BookOpen size={15} /> 第一层 · {chat.messages[0].parsed.title}</span><span>{chat.messages[0].variablesAfter.state.世界定位.时间}</span></div>
              {firstScene.maintext.split(/\n+/).map((line, i) => <p key={i}>{line}</p>)}
            </article>
            {second && <><BrushStrokeDivider />
            <article className="story-turn second-turn">
              <div className="turn-meta"><span><BookOpen size={15} /> 第二层 · {second.parsed.title}</span><span>亥正</span></div>
              {opening === 0 ? <p>「把灯移开。」<EntityReference id="btn-entity-qinghe" name="沈青禾" summary="天剑门外门弟子，炼气五层。" onOpen={() => showDetail(panelRows(state)[6][0])} />从石阶暗处走了出来，青衫尽湿。她低头看了一眼阵纹，掌中紧攥的<EntityReference id="btn-entity-ribbon" name="红色发绳" summary="沈青禾的旧信物，内侧有银线织成的「归」字。" onOpen={() => showDetail(['红尘杂物', '红色发绳', '沈青禾幼时所佩，内侧以银线织了一个「归」字。', '信物'])} />染着一点新鲜的血。你默运<EntityReference id="btn-entity-cultivation" name={world.art} summary="天剑外门的入门心法，能收束游散灵气。" onOpen={() => showDetail(panelRows(state)[0][0])} />，按住灯盏。</p> : <p>{second.parsed.maintext}</p>}
              <details className="reasoning"><summary id="toggle-reasoning"><Sparkles size={16} /> 天机推演 <span>骰点与变量</span><ChevronDown size={15} /></summary><p>天道骰 14 / 20 · 环境察觉达标。{world.clue}显现，{world.contact}进入在场人物，暂未消耗灵力。</p></details>
            </article></>}
            {(stream?.replace ? turns.slice(0, -1) : turns).map(({ id, parsed, variablesAfter, contextReport }, index) => {
              const { before, dice, title, maintext } = parsed
              const rollNotice = missingRollNotice(parsed)
              const after = variablesAfter.stats
              const position = index + (second ? 2 : 1)
              return <article key={id} className="story-turn second-turn">
                <PlayerMessage text={title} />
                {parsed.alchemy && <div className="batch-record"><Flame size={14} />炼丹{parsed.alchemySuccess===false?'失败':''} · {batchSummary(parsed.alchemy)}</div>}
                <div className="turn-meta"><span><BookOpen size={15} /> 第 {position + 1} 层</span>
                  <button id={`btn-turn-${id}-snapshot`} onClick={() => { setPreview(position); setOverlay('archive') }}>查看快照</button>
                </div>
                {rollNotice && <div className="reasoning"><p>{rollNotice}</p></div>}
                <Thought text={parsed.thinking} />
                <StoryBody text={maintext} />
                <details className="reasoning"><summary id={`toggle-turn-${id}-reasoning`}>本层天机推演<ChevronDown size={15} /></summary>
                  <p>{parsed.rollLabel ?? (dice ? `天道骰 ${dice} / 20` : '模型叙事')} · 生命 {before.health} → {after.health} · 灵力 {before.spirit} → {after.spirit} · 修为 {before.progress} → {after.progress}</p>
                  {!dice && parsed.sum !== maintext && <p>本层总结 · {parsed.sum}</p>}
                  {parsed.promptInfo && <p>{parsed.promptInfo}</p>}
                </details>
                <ContextMonitor report={contextReport}/>
              </article>
            })}
            {stream && <article className="story-turn second-turn">
              <PlayerMessage text={stream.input} />
              <Thought text={stream.thinking} />
              <StoryBody text={stream.text} receiving={!!stream.thinking} />
            </article>}
            </div>
            {mobilePanel && <button type="button" className="mobile-shade" aria-label="收起面板" onClick={() => setMobilePanel(null)} />}
            <SceneCast key={opening} people={state.在场人物} opening={opening} onInspect={index => showDetail(panelRows(state)[6][index])}
              onDismissPanel={() => setMobilePanel(null)} busy={busy || generating}
              companions={uniqueCharacterNames(chat.variables.companions)} onCompanion={markCompanion} />
            <section className="decision" aria-label="行动决策">
              {variables.cardData && clock && <ChroniclePanel key={chat.id} id={chat.id} clock={clock} raw={variables.cardData} onDispatch={music.setDispatch} />}
              <div className="decision-title"><h3>此刻，你如何应对？</h3>
                {!api ? <button className="setup-api" onClick={() => setOverlay('presets')}>配置接口，开始续写</button> :
                  <span><ArrowDown size={13} /> {openingOptions.length ? '选择行动' : generating ? '推演中' : '自由行动'}</span>}
              </div>
              {openingOptions.length > 0 && <div className="action-grid model-options">{openingOptions.map((option, i) =>
                <button key={i} disabled={busy} onClick={() => play(3, option)}>
                  <span className="action-number">{String(i + 1).padStart(2, '0')}</span><strong>{option}</strong><ArrowRight size={15} />
                </button>)}</div>}
              <form className="composer" onSubmit={e => { e.preventDefault(); if (draft.trim()) play(/调息|休息/.test(draft) ? 3 : /问|交谈/.test(draft) ? 1 : /闯|进入/.test(draft) ? 2 : 0, draft) }}>
                <label htmlFor="input-free-command" className="sr-only">自由指令</label>
                {chat.pendingAlchemy && !stream?.replace && <div className="batch-pending">
                  <button type="button" disabled={busy} onClick={() => openSystemPage('alchemy')}><Flame size={14} />{stream ? '炼制中' : '下轮炼丹'} · {batchSummary(chat.pendingAlchemy)}</button>
                  <button type="button" id="btn-cancel-batch" disabled={busy} onClick={() => queueAlchemy()}><X size={14} />撤下</button>
                </div>}
                <div className="command-line">
                  <input id="input-free-command" readOnly={generating} maxLength={240} placeholder="写下你的行动……" value={draft} onChange={e => setDraft(e.target.value)} />
                  {/* Keep the stop click from turning into a submit when abort finishes immediately. */}
                  {generating ? <button key="stop" id="btn-stop-generation" type="button" className="primary" onClick={stop}>停止生成</button>
                    : <button key="send" id="btn-send-command" type="submit" className="primary" disabled={!draft.trim() || busy}><Send size={15} /> 发送</button>}
                </div>
                <div className="composer-tools"><button type="button" id="btn-quick-listen" onClick={() => setDraft(`静听${location.当前场景}四周的动静`)}>静听</button><button type="button" id="btn-quick-ask" onClick={() => setDraft('询问眼前人方才看到了什么')}>问询</button>
                  {variables.cardData && <button type="button" id="btn-alchemy" disabled={busy} onClick={() => openSystemPage('alchemy')}><Flame size={13} />炼丹</button>}
                  <button type="button" id="btn-regenerate" disabled={busy || !turns.length} onClick={() => play(turns.at(-1)!.parsed.action!, turns.at(-1)!.parsed.title, true)}><RotateCcw size={13} /> 重掷本层</button><button type="button" id="btn-rewind" disabled={busy || !turns.length} onClick={rewind}><History size={13} /> 回退本层</button><span>{draft.length} / 240</span></div>
              </form>
            </section>
          </div>
          </div>
        </main>
        {systemsOpen && <main className="systems-page" aria-labelledby="systems-page-title">
          <div className="systems-page-heading">
            <button id="btn-return-to-narrative" data-sound="back" className="systems-back" onClick={() => setSystemsOpen(false)}><ArrowLeft size={17} /> 返回对话</button>
            <div><span className="eyebrow">{systemPage === 'profile' ? '修仙系统' : `${location.当前界域} · ${location.当前区域}`}</span><h2 id="systems-page-title" ref={systemsTitle} tabIndex={-1}>{systemPage === 'profile' ? shop.已激活系统 : systemPage === 'alchemy' ? '炼丹房' : '修仙图录'}</h2></div>
            {systemPage === 'alchemy' && <button className="systems-back alchemy-bag" {...panelIntent('xumi')} onClick={() => openSystems(1)}>储物栏 <ArrowRight size={15} /></button>}
          </div>
          <div className="systems-page-scroll" data-panel={systemPage === 'ledger' ? active.key : systemPage}>
            <CloudThunderFrame />
            {systemPage === 'alchemy' ? <AlchemyRoom build={build} raw={chat.variables.cardData} pending={chat.pendingAlchemy} busy={busy} onQueue={queueAlchemy} /> :
              systemPage === 'profile' ? <SystemProfile description={variables.cardData ? state.剧情标记.天命主线[0]?.提示 : undefined} shop={shop} busy={busy} learnedArt={stats.learnedArt} onInspect={showOffer} onRedeem={redeemSystemOffer} /> : systemContent('systems')}
          </div>
        </main>}
      </div>
    </div>

    <WaveMountainBackdrop />
    {codexOpen && <CharacterCodex chat={chat} onClose={() => setCodexOpen(false)} />}
    {atlasOpen && <MortalAtlas chronicle={clock} flags={isRecord(variables.cardData?.剧情标记) ? variables.cardData.剧情标记 : {}} state={state} opening={opening} onClose={() => setAtlasOpen(false)} />}
    <dialog ref={dialog} className={overlay === 'detail' ? 'overlay modal item-detail-dialog' : overlay && ['archive', 'shop'].includes(overlay) ? 'overlay drawer' : 'overlay modal'} aria-labelledby="overlay-title" data-overlay={overlay}
      onCancel={e => {
        e.preventDefault()
        if (overlay !== 'presets' && overlay !== 'memory') closeOverlay()
      }}
      onClick={e => {
        if (overlay !== 'presets' && overlay !== 'memory' && e.target === e.currentTarget) closeOverlay()
      }}>
      {overlay && <div className="overlay-body"><CloudThunderFrame />
        <div className="overlay-head"><div><span className="eyebrow">{overlay === 'archive' || overlay === 'presets' ? (api ? '已配置接口' : '尚未配置接口') : '苍玄界'}</span><h2 id="overlay-title" tabIndex={-1}>{overlayNames[overlay]}</h2></div><button id="btn-close-overlay" data-sound="back" aria-label="关闭" onClick={closeOverlay}><X size={21} /></button></div>


        {overlay === 'memory' && <MemoryPanel chat={chat} onToggle={toggleCharacter} onCompanion={markCompanion} draft={draft} busy={busy || generating} save={async next => {
          setWriting(true)
          try { await saveChat(next); setChat(next) } finally { setWriting(false) }
        }}/>}
        {overlay === 'archive' && <button type="button" id="btn-choose-opening" className="resource-link" disabled={busy} onClick={() => onChooseOpening(chat)}>保留当前会话，重新选卷<ArrowRight size={15} /></button>}
        {overlay === 'archive' && <ChatArchive chat={chat} busy={busy} preview={preview} onPreview={setPreview}
          ask={ask} store={store} notify={setToast} commit={commit} onLoad={activate}
          onRestore={(next, config) => {
            setPresets(config)
            if (!next) {
              onChooseOpening(chat)
              return
            }
            rememberChat(next.id)
            activate(next)
            setToast('已恢复全部备份。')
          }} />}

        {overlay === 'presets' && <PromptLibraryPanel chat={chat} draft={draft} config={presets} api={api} busy={busy}
          reading={<ReadingSettings {...reading} music={music} />}
          onApply={(config, nextApi) => {
            setApi(nextApi)
            setPresets(config)
          }} />}

        {overlay === 'shop' && <><div className="shop-balance"><Zap size={18} /> <span>可用源点</span><strong>{stats.points}</strong></div><nav className="shop-tabs" aria-label="小卖部">{(['兑换', '抽取'] as const).map((tab, index) => <button id={`btn-shop-tab-${index}`} key={tab} aria-pressed={shopTab === tab} onClick={() => setShopTab(tab)}>{tab}</button>)}</nav>
          {shopTab === '兑换' ? <><label className="filter" htmlFor="select-shop-category">货架分类 <select id="select-shop-category" value={category} onChange={e => setCategory(e.target.value)}>{['全部', ...goods.map(good => good.category)].map(value => <option key={value}>{value}</option>)}</select></label>{goods.filter(good => category === '全部' || good.category === category).map(good => <div className="product" key={good.id}><div><small>{good.category} · {good.id === 'art' ? '分支限购一次' : '不限购'}</small><h3>{good.name}</h3><p>{good.description}</p></div><div className="product-actions"><button id={`btn-shop-detail-${good.id}`} onClick={() => showOffer(good.id)}>查看详情</button><button id={`btn-redeem-${good.id}`} onClick={() => redeem(good)}>{good.id === 'art' && stats.learnedArt ? '已习得' : `${good.price} 源点`}</button></div></div>)}</> : <div className="preview draw"><Sparkles size={24} /><h3>外门补给池</h3><p>每次消耗 20 源点。演示奖池按开局和本分支的抽取次数轮转。</p><ul className="draw-pool">{drawPool.map(prize => <li key={prize.name}>{prize.name} · {prize.description}</li>)}</ul><button id="btn-shop-draw" className="primary" onClick={draw}>抽取一次</button>{stats.draws > 0 && <details><summary id="toggle-draw-history">抽取记录 · {stats.draws} 次</summary><ol>{Array.from({ length: Math.min(stats.draws, 8) }, (_, offset) => stats.draws - offset - 1).map(index => <li key={index}>第 {index + 1} 次 · {drawPool[(opening + index) % drawPool.length].name}</li>)}</ol></details>}</div>}</>}

        {overlay === 'detail' && <ItemDetail chat={chat} opening={opening} native={!!variables.cardData} row={details} state={state}>
          {detailOffer && <button id="btn-detail-redeem" className="primary" onClick={() => redeem(detailOffer)}>兑换 · {detailOffer.price} 源点</button>}
          {details[1] === '镇煞铜铃' && <button id="btn-equip-bell" className="primary" disabled={busy} onClick={() => { setStats(old => ({ ...old, bellEquipped: !old.bellEquipped })); setOverlay(detailSource); setToast(stats.bellEquipped ? '已卸下镇煞铜铃。' : '已装备镇煞铜铃。') }}>{stats.bellEquipped ? '卸下铜铃' : '装备铜铃'}</button>}
          {!detailOffer && details[1] === '回灵丹' && <button id="btn-use-pill" className="primary" disabled={!stats.pills || stats.spirit >= (attr?.法力??100) || busy} onClick={() => { setStats(old => ({ ...old, spirit: Math.min(attr?.法力??100,old.spirit+12), pills: old.pills - 1 })); setOverlay(detailSource); setToast('已服用回灵丹 · 灵力恢复') }}>使用回灵丹 · 余 {stats.pills}</button>}
        </ItemDetail>}
        {overlay === 'confirm' && confirm && <><p className="confirm-text">{confirm.text}</p><div className="modal-actions"><button id="btn-cancel-confirmation" data-sound="back" onClick={() => setOverlay(confirm.back)}>返回</button><button id="btn-confirm-action" disabled={busy} className="primary" onClick={confirm.run}>确认</button></div></>}
      </div>}
      {overlay && toast && <div className="toast dialog-toast" role="status"><ImperialSealBadge text="天机" />{toast}{showFlash && <SwordFlash key={toast} />}</div>}
    </dialog>
    {!overlay && <div className="toast-container" aria-live="polite">{toast && <div className="toast"><ImperialSealBadge text="天机" />{toast}</div>}</div>}
  </div></PortraitContext.Provider>
}

export default App




