import type { Logic, Lorebook, LorebookEntry } from './importer'

const logicByCode: Logic[] = ['and_any', 'not_all', 'not_any', 'and_all']

export interface MatchedEntry {
  bookId: string
  entry: LorebookEntry
  matchedKeywords: string[]
  score: number
  depth: number
}

export interface ScanOptions {
  activeLorebookIds?: readonly string[]
  maxDepth?: number
  history?: readonly string[]
  random?: () => number
  expand?: (text: string) => string
}

function keys(value: LorebookEntry['key']) {
  return (Array.isArray(value) ? value : (value ?? '').split(',')).map(k => k.trim()).filter(Boolean)
}

function hasWord(text: string, word: string) {
  // Unicode boundaries for literal keywords, including CJK and punctuation.
  const literal = word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return new RegExp('(?:^|[^\\p{L}\\p{M}\\p{N}_])' + literal + '(?![\\p{L}\\p{M}\\p{N}_])', 'u').test(text)
}

function match(entry: LorebookEntry, book: Lorebook, text: string, expand: (text: string) => string) {
  if (entry.constant) return []
  const sensitive = entry.caseSensitive ?? book.caseSensitive
  const whole = entry.matchWholeWords ?? book.matchWholeWords
  const normalized = sensitive ? text : text.toLowerCase()
  function includes(key: string) {
    const expanded = expand(key)
    const word = sensitive ? expanded : expanded.toLowerCase()
    return !!word && (whole ? hasWord(normalized, word) : normalized.includes(word))
  }
  const primary = keys(entry.key).filter(includes)
  if (!primary.length) return null
  const secondary = keys(entry.keysecondary)
  if (entry.selective === false || !secondary.length) return primary
  const code = entry.selectiveLogic
  const logic = typeof code === 'number' ? logicByCode[code] : code
  switch (logic) {
    case 'and_all': return secondary.every(includes) ? primary : null
    case 'not_all': return !secondary.every(includes) ? primary : null
    case 'not_any': return !secondary.some(includes) ? primary : null
    default: return secondary.some(includes) ? primary : null
  }
}

export function scanLorebooks(books: readonly Lorebook[], input: string, options: ScanOptions = {}): MatchedEntry[] {
  const { history = [], random = Math.random, expand = text => text, maxDepth = 3 } = options
  const rounds = Number.isFinite(maxDepth) ? Math.max(1, Math.floor(maxDepth)) : 3
  const active = options.activeLorebookIds && new Set(options.activeLorebookIds)
  const unique = new Map(books.filter(book => !active || active.has(book.id)).map(book => [book.id, book]))
  const candidates = Array.from(unique.values()).flatMap(book => book.entries
    .filter(entry => !entry.disable && !entry.excluded && entry.content?.trim())
    .map(entry => ({ book, entry, done: false })))
  const matched: MatchedEntry[] = []
  const recursed: string[] = []
  // Each round reads the previous round's results, independent of book order.
  for (let depth = 0; depth < rounds; depth++) {
    const next: string[] = []
    const texts = new Map<number, string>()
    for (const candidate of candidates) {
      const { entry, book } = candidate
      if (candidate.done || depth && (entry.excludeRecursion || book.recursiveScanning === false)) continue
      if (depth < Number(entry.delayUntilRecursion ?? 0)) continue
      const count = Math.max(0, Math.floor(entry.scanDepth ?? history.length))
      if (!texts.has(count)) texts.set(count, [...(count ? history.slice(-count) : []), input, ...recursed].join('\n'))
      const matchedKeywords = match(entry, book, texts.get(count)!, expand)
      if (!matchedKeywords) continue
      // Roll only once per eligible entry, even when another book triggers more rounds.
      candidate.done = true
      const chance = entry.useProbability === false ? 100 : entry.probability ?? 100
      if (chance <= 0 || (chance < 100 && random() * 100 >= chance)) continue
      matched.push({ bookId: book.id, entry, matchedKeywords, score: entry.order ?? 100, depth })
      if (!entry.preventRecursion && book.recursiveScanning !== false) next.push(expand(entry.content!))
    }
    if (!next.length) break
    recursed.push(...next)
  }
  return matched.sort((a, b) => a.score - b.score)
}

export function createLorebookEngine(source: Lorebook | Lorebook[]) {
  const books = Array.isArray(source) ? source : [source]
  return {
    scan: (text: string, context = '') => scanLorebooks(books, text, { history: [context], maxDepth: 1 }),
    recursiveScan: (text: string, maxDepth = 3, context = '') => scanLorebooks(books, text, { history: [context], maxDepth }),
  }
}
