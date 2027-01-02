import { openings } from './demoContent'

export const difficulties = ['简单', '困难', '真实修仙', '全员恶仙'] as const
export const daoStates = ['未证道', '自我为源', '顺从天道'] as const
export type DifficultyLevel = typeof difficulties[number]
export type DaoState = typeof daoStates[number]
export type RealmLayer = '凡界' | '灵界' | '仙界' | '魔界' | '冥界'

export const initial = { health: 86, spirit: 64, progress: 32, points: 80, affinity: 14, pills: 2, iron: 1, charms: 0, learnedArt: false, bellEquipped: false, draws: 0 }
export type Stats = typeof initial
export type Turn = { id: number; parent: number | null; title: string; text: string; before: Stats; after: Stats; action: number; dice: number }
export type Save = { stats: Stats; history: Turn[]; head: number | null; opening: number; difficulty: DifficultyLevel }
export type Presets = { endpoint: string; mainModel: string; sideModel: string; worldBook: boolean }
export const defaultPresets: Presets = { endpoint: 'https://example.invalid/v1', mainModel: '苍玄叙事', sideModel: '因果校验', worldBook: true }

const slotsKey = 'zhutian.save-slots.v1'
const presetsKey = 'zhutian.presets.v1'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function isNumber(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= min && value <= max
}

export function isStats(value: unknown): value is Stats {
  if (!isRecord(value)) return false
  return Object.entries(initial).every(([key, sample]) => {
    const current = value[key]
    if (typeof sample === 'boolean') return typeof current === 'boolean'
    if (key === 'affinity') return isNumber(current, -100, 120)
    if (key==='progress') return isNumber(current, 0, 100)
    if (key==='health'||key==='spirit') return isNumber(current, 0, 10000)
    return isNumber(current, 0, Number.MAX_SAFE_INTEGER)
  })
}

function isTurn(value: unknown): value is Turn {
  return isRecord(value) && isNumber(value.id, 1, Number.MAX_SAFE_INTEGER) &&
    (value.parent === null || isNumber(value.parent, 1, value.id - 1)) &&
    typeof value.title === 'string' && typeof value.text === 'string' &&
    isStats(value.before) && isStats(value.after) &&
    isNumber(value.action, 0, 3) && isNumber(value.dice, 1, 20)
}

function isSave(value: unknown): value is Save {
  if (!isRecord(value) || !isStats(value.stats) || !Array.isArray(value.history) ||
      !isNumber(value.opening, 0, openings.length - 1) || !difficulties.some(level => level === value.difficulty)) return false
  const ids = new Set<number>()
  for (const turn of value.history) {
    if (!isTurn(turn) || ids.has(turn.id) || (turn.parent !== null && !ids.has(turn.parent))) return false
    ids.add(turn.id)
  }
  return value.head === null || (typeof value.head === 'number' && ids.has(value.head))
}

export function ancestorTurns(history: Turn[], head: number | null) {
  const byId = new Map(history.map(turn => [turn.id, turn]))
  const path: Turn[] = []
  let node = head === null ? undefined : byId.get(head)
  while (node) {
    path.push(node)
    node = node.parent === null ? undefined : byId.get(node.parent)
  }
  return path.reverse()
}

export function readSlots(): (Save | null)[] {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(slotsKey) ?? 'null')
    return Array.from({ length: 3 }, (_, index) => Array.isArray(raw) && isSave(raw[index]) ? raw[index] : null)
  } catch {
    return [null, null, null]
  }
}

export function isPresets(raw: unknown): raw is Presets {
  return isRecord(raw) && typeof raw.endpoint === 'string' && typeof raw.mainModel === 'string' &&
    typeof raw.sideModel === 'string' && typeof raw.worldBook === 'boolean'
}

export function readPresets(): Presets {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(presetsKey) ?? 'null')
    if (isPresets(raw)) return raw
  } catch { /* A fresh configuration uses the mock defaults. */ }
  return defaultPresets
}

