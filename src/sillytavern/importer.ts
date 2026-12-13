import { isRecord } from '../session'
import { newChatId } from './chat'

export type Role = 'system' | 'assistant' | 'user'
export type Logic = 'and_any' | 'not_all' | 'not_any' | 'and_all'
export interface LorebookEntry {
  character?: string
  portrait?: string
  folder?: string
  uid?: number | string
  key?: string[] | string
  keysecondary?: string[] | string
  content?: string
  constant?: boolean
  disable?: boolean
  excluded?: boolean
  selective?: boolean
  selectiveLogic?: number | Logic
  caseSensitive?: boolean | null
  matchWholeWords?: boolean | null
  useProbability?: boolean
  probability?: number | null
  excludeRecursion?: boolean
  preventRecursion?: boolean
  delayUntilRecursion?: boolean | number
  scanDepth?: number | null
  order?: number
  position?: number
  depth?: number
  role?: number | Role | null
  outletName?: string
  [field: string]: unknown
}

export interface Lorebook {
  id: string
  name: string
  updatedAt: number
  entries: LorebookEntry[]
  entryKeys?: string[]
  metadata?: Record<string, unknown>
  recursiveScanning?: boolean
  caseSensitive?: boolean
  matchWholeWords?: boolean
}

export interface ChatPreset {
  id: string
  name: string
  updatedAt: number
  settings: Record<string, unknown>
}

function readObject(input: unknown) {
  const data: unknown = typeof input === 'string' ? JSON.parse(input.replace(/^\uFEFF/, '')) : structuredClone(input)
  if (!isRecord(data)) throw new TypeError('需要 JSON 对象')
  return data
}

function label(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value : fallback.replace(/\.json$/i, '')
}

function validKeys(value: unknown) {
  return value == null || typeof value === 'string' || (Array.isArray(value) && value.every(k => typeof k === 'string'))
}

export function isEntry(value: unknown): value is LorebookEntry {
  return isRecord(value) && validKeys(value.key) && validKeys(value.keysecondary) &&
    (value.probability == null || typeof value.probability === 'number' && value.probability >= 0 && value.probability <= 100) &&
    (value.position == null || typeof value.position === 'number') &&
    (value.content === undefined || typeof value.content === 'string')
}

// Keep native field names and extension properties. Keys may be sparse and
// need not equal the entry's UID or its display position.
export function importLorebook(input: unknown, filename = '导入的世界书'): Lorebook {
  const { entries, ...metadata } = readObject(input)
  if (!isRecord(entries) && !Array.isArray(entries)) throw new TypeError('缺少世界书 entries')
  const rows: unknown[] = Object.values(entries)
  if (!rows.every(isEntry) || rows.some(row => typeof row.content !== 'string')) throw new TypeError('世界书条目或关键词格式无效')
  const settings = isRecord(metadata.settings) ? metadata.settings : {}
  return {
    id: newChatId(), name: label(metadata.name, filename), updatedAt: Date.now(),
    entries: rows, entryKeys: Object.keys(entries), metadata,
    recursiveScanning: settings.recursive_scanning !== false,
    caseSensitive: settings.case_sensitive === true,
    matchWholeWords: settings.match_whole_words === true,
  }
}

export function exportLorebook(book: Lorebook) {
  const entries = Object.fromEntries(book.entries.map((entry, i) => [
    book.entryKeys?.[i] ?? String(entry.uid ?? i), entry,
  ]))
  if (Object.keys(entries).length !== book.entries.length) throw new Error('世界书条目编号重复')
  const metadata = { ...book.metadata }
  if (!book.metadata || 'name' in metadata) metadata.name = book.name
  const settings = isRecord(metadata.settings) ? { ...metadata.settings } : {}
  for (const [key, flag, fallback] of [
    ['recursive_scanning', book.recursiveScanning, true],
    ['case_sensitive', book.caseSensitive, false],
    ['match_whole_words', book.matchWholeWords, false],
  ] as const) {
    if (flag !== undefined && flag !== (settings[key] ?? fallback)) settings[key] = flag
  }
  if (Object.keys(settings).length) metadata.settings = settings
  return structuredClone({ ...metadata, entries })
}

function isPrompt(value: unknown) {
  return isRecord(value) && typeof value.identifier === 'string' &&
    (value.content == null || typeof value.content === 'string')
}

export function isPresetSettings(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value) || 'entries' in value) return false
  if (value.prompts !== undefined && (!Array.isArray(value.prompts) || !value.prompts.every(isPrompt))) return false
  if (value.prompt_order !== undefined && (!Array.isArray(value.prompt_order) ||
      !value.prompt_order.every(item => isPrompt(item) ||
        (isRecord(item) && Array.isArray(item.order) && item.order.every(isPrompt))))) return false
  return ['prompts', 'prompt_order', 'main', 'main_prompt', 'openai_max_context', 'temp_openai',
    'temperature', 'max_length', 'max_context', 'context_length', 'system_prompt'].some(key => Object.hasOwn(value, key))
}

export function importPreset(input: unknown, filename = '导入的预设'): ChatPreset {
  const settings = readObject(input)
  if (!isPresetSettings(settings)) throw new TypeError('无法识别 SillyTavern 预设或提示词顺序')
  return { id: newChatId(), name: label(settings.preset ?? settings.name, filename), settings, updatedAt: Date.now() }
}

export function exportPreset(preset: ChatPreset) {
  const data = structuredClone(preset.settings)
  if (typeof data.preset === 'string' && data.preset.trim()) data.preset = preset.name
  else if (typeof data.name === 'string' && data.name.trim()) data.name = preset.name
  return data
}
