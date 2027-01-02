import {seedBuild,applyTraining,settleBottle} from '../training'
import {presetBuild,speed,validBuild} from '../creation'
import { seedBag, settle } from '../chronicle'
import { initChronicle, type Chronicle } from '../worldEvents'
import { openingRules, validIdentity, type Identity } from '../identity'
import { actions, openings, openingWorlds, scenarioActions } from '../demoContent'
import { isGameState, projectState, type ZhutianGameState } from '../gameState'
import { ancestorTurns, daoStates, difficulties, initial, isRecord, isStats, type DifficultyLevel, type Save, type Stats } from '../session'
import { deepMerge, parseReply, type ParsedTags } from './stream-parser'
import { cardValues, openingData, projectCard } from '../card/state'
import type { Batch, ItemLocks, Recipe } from '../alchemy'
import type { MemoryChange } from './memory'
import { rewindCodex, trackCodex, type CodexEntry } from '../codex'
import type { Discovery } from '../catalog'

export type Variables = {
  opening: number
  difficulty: DifficultyLevel
  dao: number
  stats: Stats
  state: ZhutianGameState
  overrides?: Record<string, unknown>
  cardData?: Record<string, unknown>
  chronicle?: Chronicle
  /** Player-managed, saved with each floor and outside model-editable cardData. */
  companions?: string[]
}

type Decision = { title: string; action: number | null; dice: number; rollLabel?: string; before: Stats; promptInfo?: string; alchemy?: Recipe; alchemySuccess?:boolean }
export type ParsedReply = Decision & Pick<ParsedTags, 'maintext' | 'options' | 'sum'> &
  Partial<Pick<ParsedTags, 'thinking' | 'varsRaw' | 'patch' | 'warnings'>>
export type ChatMessage = {
  contextReport?: import('./context-report').ContextReport
  memorySummary?: string
  memoryChanges?: MemoryChange[]
  id: number
  role: 'assistant'
  content: string
  timestamp: number
  parsed: ParsedReply
  variablesAfter: Variables
}
export type ChatSession = {
  identity?: Identity
  openingRules?: string
  pinnedCharacters?: string[]
  codexRevision?: number
  codex?: CodexEntry[]
  discoveries?: Discovery[]
  memoryEnabled?: boolean
  id: string
  name: string
  messages: ChatMessage[]
  variables: Variables
  createdAt: number
  updatedAt: number
  branchOf?: { chatId: string; floor: number }
  pendingAlchemy?: Recipe
}

// randomUUID is unavailable when previewing over a phone's local HTTP network.
export function newChatId() {
  return crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, '0')).join('')
}

function variablesFor(base: Omit<Variables, 'state'>, messages: Pick<ChatMessage, 'id' | 'parsed'>[]): Variables {
  const { opening, stats, dao } = base
  if (base.cardData) return { ...base, state: projectCard(base.cardData, stats, dao) }
  const projected = projectState(opening, stats, messages, daoStates[dao])
  const state = base.overrides ? deepMerge(projected, base.overrides) : projected
  return { ...base, state }
}

// Inventory and preview changes affect the live session only, never a finished floor.
export function updateLive(chat: ChatSession, stats: Stats, dao = chat.variables.dao): ChatSession {
  if (chat.variables.cardData) {
    const changed = cardValues(chat.variables.cardData, chat.variables.stats, {
      stats, 用户面板: { 证道: daoStates[dao],
        ...(stats.learnedArt ? { 功法: { 辅修功法: { 归息篇: {} } } } : {}) },
    })
    if (!changed) throw new TypeError('角色变量异常')
    return trackCodex({ ...chat, updatedAt: Date.now(), variables: { ...chat.variables, ...changed } })
  }
  return trackCodex({ ...chat, updatedAt: Date.now(), variables: variablesFor({ ...chat.variables, stats, dao }, chat.messages) })
}

// The prompt flattens world fields and stats. Keep their mirrored UI values
// in sync, while persisting custom fields across subsequent projections.
function applyPatch(base: Variables, patch: Record<string, unknown>, messages: Pick<ChatMessage, 'id' | 'parsed'>[], locked?: ItemLocks) {
  if (base.cardData) {
    const values = cardValues(base.cardData, base.stats, patch, locked)
    return values && { ...base, ...values }
  }
  const { stats: changes, state, ...flat } = patch
  if ((changes !== undefined && !isRecord(changes)) || (state !== undefined && !isRecord(state))) return null
  const world = deepMerge(isRecord(state) ? state : {}, flat)
  const stats: Record<string, unknown> = { ...base.stats }
  const player = world.用户面板
  if (isRecord(player)) {
    for (const [key, stat] of Object.entries({ 生命: 'health', 灵力: 'spirit', 修炼进度: 'progress' })) {
      if (Object.hasOwn(player, key)) {
        stats[stat] = player[key]
        delete player[key]
      }
    }
  }
  const shop = world['MudShooter的小卖部']
  if (isRecord(shop) && Object.hasOwn(shop, '系统点数')) {
    stats.points = shop.系统点数
    delete shop.系统点数
  }
  for (const key of Object.keys(initial)) {
    if (Object.hasOwn(world, key)) {
      stats[key] = world[key]
      delete world[key]
    }
  }
  const updated = deepMerge(stats, isRecord(changes) ? changes : {})
  if (!isStats(updated)) return null
  const overrides = deepMerge(base.overrides ?? {}, world)
  const next = variablesFor({ ...base, stats: updated, overrides }, messages)
  return isGameState(next.state) ? next : null
}

// Pre-calendar saves and their snapshots get the same draw every time they are opened.
export function clockFor(chat: ChatSession) {
  return chat.variables.chronicle ?? (chat.variables.cardData
    ? initChronicle(chat.variables.cardData, chat.identity?.age, chat.createdAt >>> 0)
    : undefined)
}

export function previewVariables(chat: ChatSession, patch: Record<string, unknown>, locked?: ItemLocks) {
  if (!Object.keys(patch).length) return chat.variables
  return applyPatch(chat.variables, patch, chat.messages, locked) ?? chat.variables
}

// The narrator supplies the resolved stats. Project the entire world including this reply
// before freezing a separate copy for history.
export function missingRollNotice({ dice, rollLabel, thinking }: ParsedReply) {
  if (!dice || !rollLabel || !thinking) return
  if (/(?:抽取骰点?|玩家原始骰点?|玩家骰点)[\s*]*[=:：＝][\s*【「]*未投掷/.test(thinking)) {
    return '模型写了「未投掷」，本层实掷为 ' + rollLabel + '。请核对本层结果。'
  }
}

export function appendAssistantReply(chat: ChatSession, id: number, content: string, decision: Decision, after: Stats, reply = parseReply(content), batch?: Batch): ChatSession {
  const timestamp = Date.now()
  const { opening } = chat.variables
  const parsed: ParsedReply = {
    ...structuredClone(decision), maintext: reply.maintext, sum: reply.sum || reply.maintext,
    options: reply.options.length || chat.variables.cardData || !decision.dice ? [...reply.options] : opening === 0 ? actions.map(a => a.title) : [...scenarioActions],
    thinking: reply.thinking, varsRaw: reply.varsRaw, patch: structuredClone(reply.patch), warnings: [...reply.warnings],
  }
  const beat = { id, parsed }
  const messages = [...chat.messages, beat]
  const base = { ...chat.variables, stats: structuredClone(after) }
  const patch = base.cardData && reply.sum ? deepMerge({ 剧情标记: { 剧情总结: reply.sum } }, reply.patch) : reply.patch
  let changed = batch || Object.keys(patch).length ? applyPatch(base, patch, messages, batch?.after) : undefined
  if (changed === null) parsed.warnings?.push('变量格式与角色数据不符，已跳过该补丁。')
  if (batch) {
    changed ??= applyPatch(base, {}, messages, batch.after)
    if (!changed) throw new Error('炼丹结算失败')
    parsed.alchemy = structuredClone(batch.recipe)
    parsed.alchemySuccess = batch.success
  }
  let variables = changed ?? variablesFor(base, messages)
  if (base.cardData && variables.cardData) {
    const raw = structuredClone(variables.cardData)
    const build=chat.identity?.build, clock=clockFor(chat)!
    const planned=build&&applyTraining(base.cardData,raw,build,decision.title,reply.maintext)
    const chronicle = settle(base.cardData, raw, clock, chat.identity?.age, reply.maintext, parsed.warnings!, batch?.after,planned?Infinity:build?speed(build):1)
    if(build?.talents.includes('神秘小瓶'))settleBottle(base.cardData,raw,decision.title,chronicle.day-clock.day)
    const values = cardValues(raw, variables.stats, {}, batch?.after)
    if (!values) throw new Error('天道年表结算失败')
    variables = { ...variables, ...values, chronicle }
  }
  const message: ChatMessage = { ...beat, role: 'assistant', content, timestamp, variablesAfter: structuredClone(variables) }
  return trackCodex({ ...chat, pendingAlchemy: undefined, messages: [...chat.messages, message], variables, updatedAt: timestamp })
}

// Both operations include the selected, zero-based floor. Reject invalid targets
// instead of silently slicing from the end or falling back to current variables.
function snapshotAt(chat: ChatSession, index: number): ChatSession {
  const snapshot = chat.messages[index]?.variablesAfter
  if (!Number.isInteger(index) || !snapshot) throw new RangeError('楼层不存在或缺少快照')
  return {
    ...chat, codex: undefined, discoveries: undefined, pendingAlchemy: undefined, messages: structuredClone(chat.messages.slice(0, index + 1)),
    variables: structuredClone(snapshot), updatedAt: Date.now(),
  }
}

export function truncateChatAt(chat: ChatSession, index: number): ChatSession {
  return rewindCodex(chat, snapshotAt(chat,index))
}

export function branchChat(source: ChatSession, index: number, name?: string): ChatSession {
  const copy = trackCodex(snapshotAt(source, index))
  return {
    ...copy, id: newChatId(), createdAt: copy.updatedAt,
    name: name?.trim() || copy.messages[0].parsed.title + ' · 第' + (index + 1) + '层分支',
    branchOf: { chatId: source.id, floor: index + 1 },
  }
}

// The two branches belong to the opening itself. Old saves also have the
// copy-and-paste instructions at the end of the first floor's narrative.
function parseOpening(title: string, text: string) {
  const pair = title === '真武秘境' && /\r?\n请二选一[^\n]*\n1([^\r\n]+)\r?\n2([^\r\n]+)\s*$/.exec(text)
  return pair
    ? { maintext: text.slice(0, pair.index).trimEnd(), options: [pair[1], pair[2]] }
    : { maintext: text, options: [] }
}

export function openingScene(chat: ChatSession) {
  const first = chat.messages[0].parsed
  if (!chat.variables.cardData || first.title !== '真武秘境') return { maintext: first.maintext, options: [] }
  const { maintext, options } = parseOpening(first.title, first.maintext)
  const choices = options.length ? options : first.options
  return { maintext, options: chat.messages.length === 1 ? choices.slice(0, 2) : [] }
}

// Preview and first floor must resolve the same preset without saving a preview.
export function prepareOpening(opening: number, difficulty: DifficultyLevel, name: string, identity?: Identity) {
  if (identity && (!validIdentity(identity) || identity.name !== name)) throw new Error('主控资料与故事背景不符，请重新选择。')
  const { title, text, raw } = openingData(opening, name)
  seedBag(raw)
  if (identity && !identity.build) {
    const shop = raw.MudShooter的小卖部
    identity = { ...identity, build: presetBuild(isRecord(shop) ? shop.气运值 : undefined) }
  }
  if(identity?.build){
    if(!validBuild(identity.build,difficulty))throw new Error('创建点数或天赋配置无效，请重新分配。')
    seedBuild(raw,identity.build)
  }
  const data = cardValues(raw, { ...initial, pills: 0, iron: 0, affinity: 0 })
  if (!data) throw new Error('开局变量无效')
  return { data, title, text, raw, identity }
}

export function createCardChat(opening: number, difficulty: DifficultyLevel, name: string, profile?: Identity): ChatSession {
  const { data, title, text, raw, identity } = prepareOpening(opening, difficulty, name, profile)
  const variables = { ...data, opening, difficulty, chronicle: initChronicle(raw, identity?.age) }
  const timestamp = Date.now()
  const parsed: ParsedReply = { title, ...parseOpening(title, text), sum: data.state.剧情标记.当前剧情总结,
    action: null, dice: 0, before: { ...data.stats } }
  return trackCodex({ identity, openingRules: identity && openingRules(identity), id: newChatId(), name: title, createdAt: timestamp, updatedAt: timestamp, variables,
    messages: [{ id: -1, role: 'assistant', content: text, timestamp, parsed, variablesAfter: structuredClone(variables) }] })
}

// Preserve the original two-floor opening when migrating old demo saves.
export function createChat(opening: number, difficulty: DifficultyLevel): ChatSession {
  const level = difficulties.indexOf(difficulty)
  const stats = { ...initial, spirit: [82, 64, 54, 44][level], points: [100, 80, 65, 50][level], health: [95, 86, 78, 70][level], progress: initial.progress - (opening % 9) * 2 }
  const now = Date.now()
  const world = openingWorlds[opening]
  const empty: ChatSession = {
    id: newChatId(), name: openings[opening][0], messages: [], createdAt: now, updatedAt: now,
    variables: variablesFor({ opening, difficulty, stats, dao: 0 }, []),
  }
  const first = appendAssistantReply(empty, -1, opening === 0
    ? '雨从檐角一线一线地垂下来。你提着灯走过山门，远处钟响了两声，第三声却迟迟未至。\n断剑坪的青石被雨洗得发亮。旧阵边缘有一行反刻的符文，正从石缝中浮出，像一列逆水而游的小鱼。'
    : openings[opening][2], { title: opening === 0 ? '子夜巡山' : '初入此界', action: null, before: stats, dice: 0 }, stats)
  return appendAssistantReply(first, 0, opening === 0
    ? `「把灯移开。」沈青禾从石阶暗处走了出来，青衫尽湿。她低头看了一眼阵纹，掌中紧攥的红色发绳染着一点新鲜的血。你默运${world.art}，按住灯盏。`
    : world.second, { title: opening === 0 ? '雨中来客' : '异兆', action: null, before: stats, dice: 14 }, stats)
}

// Old slots contain a tree, including abandoned rerolls. Preserve every leaf.
export function migrateSlot(slot: Save, id: string): ChatSession[] {
  const root = createChat(slot.opening, slot.difficulty)
  const parents = new Set(slot.history.map(turn => turn.parent))
  const otherHeads = slot.history.filter(turn => turn.id !== slot.head && !parents.has(turn.id))
  return [slot.head, ...otherHeads.map(turn => turn.id)].map((head, i) => {
    let chat = { ...root, id: i ? newChatId() : id }
    for (const turn of ancestorTurns(slot.history, head)) {
      const { title, dice, action, before } = turn
      chat = appendAssistantReply(chat, turn.id, turn.text, { title, dice, action, before }, turn.after)
    }
    return i ? { ...chat, name: root.name + ' · 旧分支 ' + head } : updateLive(chat, slot.stats)
  })
}
