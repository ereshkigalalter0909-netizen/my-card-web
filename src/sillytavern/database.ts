import { validChronicle } from '../worldEvents'
import { openingRules, validIdentity } from '../identity'
import Dexie, { type Table } from 'dexie'
import { validRecipe } from '../alchemy'
import { ensureCodex, validCodex } from '../codex'
import { validDiscoveries } from '../catalog'
import { wavePresetId } from '../card/state'
import { openings } from '../demoContent'
import { isGameState } from '../gameState'
import { daoStates, difficulties, isPresets, isRecord, isStats, readPresets, readSlots, type Presets } from '../session'
import { migrateSlot, newChatId, type ChatSession } from './chat'
import { deepMerge } from './stream-parser'
import { isEntry, isPresetSettings, type Lorebook } from './importer'
import { validChanges } from './memory'

type NamedRecord = { id: string; name: string; updatedAt: number }
type Preset = NamedRecord & { config?: Presets; settings?: Record<string, unknown> }
type Setting = { key: string; value: unknown }
export const slotIds = ['slot-1', 'slot-2', 'slot-3']
export const presetId = 'narrative'

export class SillyTavernWebDB extends Dexie {
  declare lorebooks: Table<Lorebook, string>
  declare presets: Table<Preset, string>
  declare settings: Table<Setting, string>
  declare chats: Table<ChatSession, string>

  constructor(name = 'SillyTavernWebDB') {
    super(name)
    this.version(1).stores({
      lorebooks: 'id, name, updatedAt',
      presets: 'id, name, updatedAt',
      settings: 'key',
      chats: 'id, name, updatedAt',
    })
    // Only the first database creation reads the old keys. A restore must never
    // bring back deleted slots from localStorage.
    this.on('populate', async tx => {
      await tx.table('presets').add(presetRow(readPresets()))
      await tx.table('settings').add({ key: 'activePresetId', value: wavePresetId })
      for (const [i, slot] of readSlots().entries()) {
        if (slot) await tx.table('chats').bulkAdd(migrateSlot(slot, slotIds[i]))
      }
    })
  }
}

export const db = new SillyTavernWebDB()
const tabKey = 'zhutian.current-chat'

// Each tab may be playing a different branch. Only store its ID here.
export function rememberChat(id: string | null) {
  try {
    if (id) sessionStorage.setItem(tabKey, id)
    else sessionStorage.removeItem(tabKey)
  } catch { /* Manual saves remain available without session storage. */ }
}

export function currentChatId() {
  try { return sessionStorage.getItem(tabKey) } catch { return null }
}

export function presetRow(config: Presets): Preset {
  return { id: presetId, name: '天机预设', config, updatedAt: Date.now() }
}

export async function saveChat(chat: ChatSession, source?: ChatSession) {
  await db.transaction('rw', db.chats, db.settings, async () => {
    if (source) await db.chats.put(ensureCodex(source))
    await db.chats.put(ensureCodex(chat))
    await db.settings.put({ key: 'activeChatId', value: chat.id })
  })
  rememberChat(chat.id)
}

export type ChatSummary = Pick<ChatSession, 'id' | 'name' | 'updatedAt'> & {
  floors: number
  player: string
  difficulty: ChatSession['variables']['difficulty'] | undefined
  branch: boolean
  action: string
  preview: string
}

function excerpt(text: string, limit: number) {
  const chars = Array.from(text.replace(/\s+/g, ' ').trim())
  return chars.length > limit ? chars.slice(0, limit).join('') + '…' : chars.join('')
}

// Persistence is origin-wide and optional. Denial must never block IndexedDB writes.
export async function protectStorage(request = false) {
  try {
    const storage = navigator.storage
    if (await storage?.persisted?.()) return true
    return request && !!(await storage?.persist?.())
  } catch { return false }
}

function summarize({ id, name, messages, updatedAt, variables, branchOf }: ChatSession): ChatSummary {
  // A partial legacy entry must not interrupt the cursor for all other saves.
  const rows = Array.isArray(messages) ? messages : []
  const latest = rows.at(-1)?.parsed
  const asText = (s: unknown) => typeof s === 'string' ? s.trim() : ''
  return {
    id, name: asText(name) || '未命名存档', updatedAt: Number.isSafeInteger(updatedAt) ? updatedAt : 0,
    floors: rows.length, player: asText(variables?.state?.用户面板?.姓名) || '未知',
    action: latest?.action != null ? excerpt(asText(latest.title), 36) : '',
    preview: excerpt(asText(latest?.sum) || asText(latest?.maintext), 90),
    difficulty: difficulties.find(level => level === variables?.difficulty), branch: !!branchOf,
  }
}

export async function listChats(database = db) {
  const summaries: ChatSummary[] = []
  await database.chats.each(row => { summaries.push(summarize(row)) })
  return summaries.sort((a, b) => b.updatedAt - a.updatedAt)
}

export async function listSlots(database = db) {
  return (await database.chats.bulkGet(slotIds)).map(row => row && summarize(row))
}

function retainedCopy(row: ChatSession, label: string) {
  return { ...row, id: newChatId(), name: label + ' · ' + row.name }
}

// Read and write in one transaction. An unloaded list is never proof of an empty slot.
export async function writeSlot(chat: ChatSession, id: string, confirmed?: ChatSummary, database = db) {
  if (!slotIds.includes(id)) throw new Error('存档槽无效')
  return database.transaction('rw', database.chats, async () => {
    const old = await database.chats.get(id)
    if (old) {
      const current = summarize(old)
      if (confirmed?.id !== id || confirmed.updatedAt !== current.updatedAt) return current
      await database.chats.add(retainedCopy(old, '存档 ' + (slotIds.indexOf(id) + 1) + ' 覆盖前'))
    }
    const updatedAt = Math.max(Date.now(), (confirmed?.updatedAt ?? 0) + 1)
    await database.chats.put({ ...chat, id, updatedAt })
  })
}

export async function deleteChat({ id, updatedAt }: ChatSummary) {
  await db.transaction('rw', db.chats, db.settings, async () => {
    const saved = await db.chats.get(id)
    if (!saved || summarize(saved).updatedAt !== updatedAt) throw new Error('存档已变更')
    await db.chats.delete(id)
    if ((await db.settings.get('activeChatId'))?.value === id) await db.settings.delete('activeChatId')
  })
  if (currentChatId() === id) rememberChat(null)
}

// Manual slots are checkpoints. Continue in a separate session so autosaves leave them intact.
export async function loadChat(id: string) {
  const chat = await db.transaction('rw', db.chats, db.settings, async () => {
    const row = await db.chats.get(id)
    if (!row?.variables?.state?.用户面板 || !row.messages?.length) throw new Error('会话不存在或缺少必要数据')
    const ready = ensureCodex(row)
    const saved = ready.identity && !ready.openingRules
      ? { ...ready, openingRules: openingRules(ready.identity) } : ready
    if (saved!==row) await db.chats.put(saved)
    if (slotIds.includes(id)) {
      saved.id = newChatId()
      saved.createdAt = saved.updatedAt = Date.now()
      await db.chats.add(saved)
    }
    await db.settings.put({ key: 'activeChatId', value: saved.id })
    return saved
  })
  rememberChat(chat.id)
  return chat
}

export interface FullBackup {
  version: 1
  exportedAt: number
  lorebooks: Lorebook[]
  presets: Preset[]
  settings: Setting[]
  chats: ChatSession[]
}

export async function exportAllData(database = db): Promise<FullBackup> {
  return database.transaction('r', database.tables, async () => ({
    version: 1 as const, exportedAt: Date.now(),
    lorebooks: await database.lorebooks.toArray(),
    presets: await database.presets.toArray(),
    settings: await database.settings.toArray(),
    chats: await database.chats.toArray(),
  }))
}

function isNamed(row: unknown): row is NamedRecord & Record<string, unknown> {
  return isRecord(row) && typeof row.id === 'string' && !!row.id && typeof row.name === 'string' &&
    Number.isSafeInteger(row.updatedAt)
}

function validVariables(value: unknown) {
  if (!isRecord(value) || !isStats(value.stats) || typeof value.opening !== 'number' || !openings[value.opening] ||
      !difficulties.some(level => level === value.difficulty) || typeof value.dao !== 'number' || !daoStates[value.dao]) return false
  if (value.chronicle !== undefined && !validChronicle(value.chronicle)) return false
  if (value.companions !== undefined && (!Array.isArray(value.companions) ||
      value.companions.some(name => typeof name !== 'string' || !name.trim()) ||
      new Set(value.companions).size !== value.companions.length)) return false
  if (value.cardData !== undefined && (!isRecord(value.cardData) || !isRecord(value.cardData.用户面板) ||
      !isRecord(value.cardData.世界定位) || !isRecord(value.cardData.MudShooter的小卖部))) return false
  return isGameState(value.state) && (value.overrides === undefined ||
    (isRecord(value.overrides) && isGameState(deepMerge(value.state, value.overrides))))
}

function validChat(row: unknown) {
  if (!isRecord(row) || !isNamed(row) || !Number.isSafeInteger(row.createdAt) || !validVariables(row.variables) ||
      !Array.isArray(row.messages) || !row.messages.length) return false
  if (row.pinnedCharacters !== undefined && (!Array.isArray(row.pinnedCharacters) ||
      !row.pinnedCharacters.every(name => typeof name === 'string' && !!name.trim()) ||
      new Set(row.pinnedCharacters).size !== row.pinnedCharacters.length)) return false
  if (row.openingRules !== undefined && (!row.identity || typeof row.openingRules !== 'string' || !row.openingRules.trim())) return false
  if (row.identity !== undefined && !validIdentity(row.identity)) return false
  if (row.pendingAlchemy !== undefined && !validRecipe(row.pendingAlchemy)) return false
  if (row.memoryEnabled !== undefined && typeof row.memoryEnabled !== 'boolean') return false
  if (row.codex !== undefined && !validCodex(row.codex,row.messages.length)) return false
  if (row.discoveries !== undefined && !validDiscoveries(row.discoveries)) return false
  let previousId = -2
  for (const [index, message] of row.messages.entries()) {
    if (!isRecord(message) || !Number.isSafeInteger(message.timestamp) || message.role !== 'assistant' ||
        typeof message.id !== 'number' || !Number.isSafeInteger(message.id) || message.id <= previousId ||
        (index === 0 && message.id !== -1) ||
        typeof message.content !== 'string' || !validVariables(message.variablesAfter)) return false
    if (message.memorySummary !== undefined && typeof message.memorySummary !== 'string') return false
    if (message.memoryChanges !== undefined && !validChanges(message.memoryChanges, index + 1)) return false
    const p = message.parsed
    if (!isRecord(p) || typeof p.title !== 'string' || typeof p.maintext !== 'string' ||
        (p.alchemy !== undefined && !validRecipe(p.alchemy)) ||
        (p.thinking !== undefined && typeof p.thinking !== 'string') ||
        (p.promptInfo !== undefined && typeof p.promptInfo !== 'string') ||
        (p.rollLabel !== undefined && typeof p.rollLabel !== 'string') ||
        !isStats(p.before) || typeof p.sum !== 'string' || !Array.isArray(p.options) ||
        !p.options.every(o => typeof o === 'string') || !Number.isSafeInteger(p.dice) ||
        (message.id <= 0 ? p.action !== null : !(typeof p.action === 'number' && [0, 1, 2, 3].includes(p.action)))) return false
    previousId = message.id
  }
  return true
}

export function parseBackup(input: unknown): FullBackup {
  const value = typeof input === 'string' ? JSON.parse(input) : input
  if (!isRecord(value) || value.version !== 1 || !Number.isSafeInteger(value.exportedAt) ||
      !Array.isArray(value.lorebooks) || !value.lorebooks.every(r => isNamed(r) && Array.isArray(r.entries) && r.entries.every(isEntry)) ||
      !Array.isArray(value.presets) || !value.presets.every(r => isNamed(r) &&
        (r.id === presetId ? isPresets(r.config) && (r.settings === undefined || isPresetSettings(r.settings)) : isPresetSettings(r.settings) || isPresets(r.config))) ||
      !Array.isArray(value.settings) || !value.settings.every(r => isRecord(r) && typeof r.key === 'string' && r.key && Object.hasOwn(r, 'value')) ||
      !Array.isArray(value.chats) || !value.chats.every(validChat)) throw new Error('备份版本或数据格式无效')
  const backup = value as unknown as FullBackup
  return {...backup, chats: backup.chats.map(ensureCodex)}
}

export async function importAllData(input: unknown, database = db) {
  const backup = parseBackup(input)
  await database.transaction('rw', database.tables, async () => {
    if (new Set(backup.chats.map(row => row.id)).size !== backup.chats.length) throw new Error('备份包含重复存档')
    await database.presets.clear()
    await database.lorebooks.clear()
    await database.settings.clear()
    await database.lorebooks.bulkAdd(backup.lorebooks)
    await database.presets.bulkAdd(backup.presets)
    await database.settings.bulkAdd(backup.settings)
    // Restore settings and the selected progress without deleting unrelated saves.
    for (const incoming of backup.chats) {
      const existing = await database.chats.get(incoming.id)
      if (existing) {
        if (JSON.stringify(existing) === JSON.stringify(incoming)) continue
        await database.chats.add(retainedCopy(existing, '恢复前'))
      }
      await database.chats.put(incoming)
    }
  })
}

export async function exportBackupJSON(database = db, current?: ChatSession) {
  const backup = await exportAllData(database)
  // Export even if the browser has no space left for another write.
  if (current) {
    backup.chats = [...backup.chats.filter(row => row.id !== current.id), ensureCodex(current)]
    backup.settings = [...backup.settings.filter(row => row.key !== 'activeChatId'), { key: 'activeChatId', value: current.id }]
  }
  return JSON.stringify(backup)
}
