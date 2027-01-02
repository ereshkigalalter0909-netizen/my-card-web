import type { PromptMessage } from './prompt-assembler'
import type { Selection } from './scheduler'
import type { MatchedEntry } from './lorebook-engine'

export type ContextRow = { name: string; reason: string; tokens: number }
export type ContextCategory = '人物' | '区域' | '世界规则' | '预设' | '历史正文' | '记忆' | '状态变量' | '本轮输入与判定'
type Loaded = ContextRow & { category: ContextCategory }
export interface ContextOptions {
  smart: boolean
  bookId: string
  trimNoise: boolean
  selections: Selection[]
  deferred: ContextRow[]
  auxiliaryHistory?: number
}
export interface ContextReport {
  smart: boolean
  total: number
  saved: number
  loaded: Loaded[]
  deferred: ContextRow[]
  historyCount: number
  historyAvailable: number
  historyDropped: number
  limit: number
  reserve: number
  auxiliary?: number
}

// Local approximation for mixed Chinese prose and structured prompts. Never billed usage.
export function estimateTokens(text: string) {
  let weight = 0
  for (const ch of text) {
    const c = ch.codePointAt(0)!
    if (c <= 32) weight += .16
    else if (c < 128) weight += c >= 48 && c <= 57 ? 1 : .34
    else if (c >= 0x4e00 && c <= 0x9fff) weight += 1
    else if ((c >= 0x3000 && c <= 0x303f) || (c >= 0xff00 && c <= 0xffef)) weight += .8
    else weight += 1
  }
  return Math.ceil(weight)
}

export function contextCost(message: PromptMessage) {
  return estimateTokens(message.content) + 4
}

export function contextMeter(options: ContextOptions) {
  const labels = new Map<PromptMessage, Loaded[]>()
  const rules = new Set<PromptMessage>()
  const deferred = [...options.deferred]
  function opening(message: PromptMessage) {
    rules.add(message)
    labels.set(message,[{category:'世界规则',name:'本档开局设定',reason:'每轮首条系统消息',tokens:contextCost(message)}])
  }

  function world(message: PromptMessage, match: MatchedEntry) {
    const {entry, matchedKeywords, depth} = match
    const id = Number(entry.uid)
    const name = String(entry.comment || entry.uid || '未命名条目')
    const builtin = match.bookId === options.bookId
    if (builtin && id === 130) rules.add(message)
    if (builtin && (id === 62 || id === 27)) {
      const dynamic = options.selections.filter(s=>!!s.character === (id === 62))
      if (dynamic.length) {
        let offset = 0
        const parts = dynamic.map(({name,reason,chars}): Loaded => {
          const tokens = estimateTokens((entry.content ?? '').slice(offset,offset+chars))
          offset += chars + 1
          return {category:id === 62 ? '人物' : '区域',name,reason,tokens}
        })
        // Macros, separators and the message envelope can change the final size.
        const scale = contextCost(message) / (parts.reduce((n,p)=>n+p.tokens,0) || 1)
        for (const part of parts) part.tokens = Math.floor(part.tokens * scale)
        parts[0].tokens += contextCost(message) - parts.reduce((n,p)=>n+p.tokens,0)
        labels.set(message,parts)
        return
      }
    }
    const pinned = name.startsWith('红尘标记 · ')
    const reason = pinned ? '手动标记' : matchedKeywords.length ?
      (depth ? '递归匹配' : '关键词') + ' · ' + matchedKeywords.join('、').slice(0,80) :
      /丹方$|^蛊修名录$/.test(name) ? '本轮相关' : '常驻或模板'
    const category = pinned || entry.character ? '人物' : builtin && id === 8 ? '区域' : '世界规则'
    labels.set(message,[{category,name,reason,tokens:contextCost(message)}])
  }

  function preset(message: PromptMessage, id: string, name: string, raw: string) {
    if (options.trimNoise && id === 'wave-noise-anchor' && /^(\{\{random::[א-ת0-9:]+\}\}\s*)+$/.test(raw)) {
      deferred.push({name,reason:'跳过纯随机字符',tokens:contextCost(message)})
      return false
    }
    labels.set(message,[{category:'预设',name,reason:'当前预设启用',tokens:contextCost(message)}])
    return true
  }

  function finish(messages: PromptMessage[], history: PromptMessage[], originalCount: number,
      limit: number, reserve: number, historyRemaining: number, tail: Set<PromptMessage>) {
    const loaded: Loaded[] = []
    const historySet = new Set(history)
    const kept: PromptMessage[] = []
    let historyTokens = 0
    for (const m of messages) {
      const label = labels.get(m)
      if (label) loaded.push(...label)
      else if (historySet.has(m)) {
        kept.push(m)
        historyTokens += contextCost(m)
      } else {
        const category = m.content.startsWith('[记忆库]') || m.content.startsWith('【红尘标记】') ? '记忆' :
          m.content.startsWith('[当前变量状态]') ? '状态变量' : '本轮输入与判定'
        const name = category === '记忆' ? (m.content.startsWith('[记忆库]') ? '记忆库与人物旧忆' : '红尘标记') :
          category === '状态变量' ? '当前状态与输出格式' : m.role === 'user' ? '玩家行动与回执' :
          tail.has(m) ? '判定或物品变更' : '开局身份'
        loaded.push({category,name,reason:'随本轮发送',tokens:contextCost(m)})
      }
    }
    if (kept.length) loaded.push({category:'历史正文',name:'近期对话',reason:'按时间保留最近内容',tokens:historyTokens})
    const total = loaded.reduce((n,row)=>n+row.tokens,0)
    const report: ContextReport = {
      smart:options.smart, total, loaded:loaded.sort((a,b)=>b.tokens-a.tokens),
      saved:deferred.reduce((n,row)=>n+row.tokens,0), deferred:deferred.sort((a,b)=>b.tokens-a.tokens),
      limit, reserve, historyCount:kept.length, historyDropped:originalCount-kept.length,
      historyAvailable:Math.max(0,Math.floor(Math.min(historyRemaining,limit-reserve-total))),
    }
    let auxiliary: PromptMessage[] | undefined
    if (options.smart && options.auxiliaryHistory) {
      const recent = new Set(kept.slice(-options.auxiliaryHistory))
      auxiliary = messages.filter(m=>rules.has(m) || recent.has(m) || tail.has(m))
      report.auxiliary = auxiliary.reduce((sum,m)=>sum+contextCost(m),0)
    }
    return {contextReport:report,auxiliary}
  }
  return { opening, world, preset, finish }
}
