import { identityBookId } from '../identity'
import { waveNarrative } from './wave-narrative'
import { isRecord } from '../session'
import type { ChatPreset, Lorebook, Role } from './importer'
import { scanLorebooks, type ScanOptions } from './lorebook-engine'
import { contextMeter, type ContextOptions } from './context-report'

export type PromptMessage = { role: Role; content: string }
interface MacroContext {
  userName: string
  characterName: string
  userInput: string
  variables?: Record<string, unknown>
}
export interface AssembleOptions extends MacroContext, Pick<ScanOptions, 'maxDepth' | 'random' | 'activeLorebookIds'> {
  matches?: ReturnType<typeof scanLorebooks>
  preset: Pick<ChatPreset, 'settings'>
  lorebooks: readonly Lorebook[]
  history: readonly PromptMessage[]
  characterId?: string | number
  formatPrompt?: string
  pinnedContext?: string
  inventoryMessage?: string
  dicePrompt?: string
  diceReceipt?: string
  memory?: (budget: number) => string
  variableGuide?: string
  budgetBookId?: string
  countTokens?: (message: PromptMessage) => number
  monitor?: ContextOptions
}

export const defaultFormat = '请按顺序输出 <maintext>剧情正文</maintext>、<sum>本层摘要</sum>、<vars>变量更新 JSON 对象</vars>。不要列出行动选项。'
const defaultOrder = ['main', 'worldInfoBefore', 'personaDescription', 'charDescription', 'charPersonality',
  'scenario', 'worldInfoAfter', 'dialogueExamples', 'chatHistory', 'jailbreak']
const fields: Record<string, string> = {
  main: 'main_prompt', charDescription: 'character_description', charPersonality: 'character_personality',
  personaDescription: 'persona_description', dialogueExamples: 'dialogue_examples', jailbreak: 'jailbreak_prompt',
}

export function replaceMacros(template: string, context: MacroContext) {
  return template.replace(/\{\{([^{}]+)\}\}/g, (original, key: string) => {
    const name = key.trim()
    switch (name.toLowerCase()) {
      case 'user': return context.userName
      case 'char': return context.characterName
      case 'original': return context.userInput
    }
    let value: unknown = context.variables
    const path = context.variables && Object.hasOwn(context.variables, name) ? [name] : name.split('.')
    for (const part of path) {
      if (!isRecord(value) || !Object.hasOwn(value, part)) return original
      value = value[part]
    }
    return typeof value === 'object' ? JSON.stringify(value) : String(value)
  })
}

function rows(raw: unknown): Record<string, unknown>[] {
  return Array.isArray(raw) ? raw.filter(isRecord) : []
}

// Only ordered preset blocks can assign these temporary variables. Neither the
// transcript nor the card's persistent state participates in the scratch space.
function presetExpander(context: MacroContext, random: () => number) {
  const locals = new Map<string, string>()
  // The time and weather templates contain literal single-brace placeholders.
  return (template: string) => template.replace(/\{\{([\s\S]*?)\}\}/g, (original, key: string) => {
    if (key.trimStart().startsWith('//')) return ''
    const [verb, ...parts] = key.split('::')
    if (!parts.length) return replaceMacros(original, context)
    switch (verb.trim().toLowerCase()) {
      case 'random': return parts[Math.floor(random() * parts.length)] ?? ''
      case 'setvar':
        locals.set(parts[0].trim(), parts.slice(1).join('::'))
        return ''
      case 'getvar': return locals.get(parts[0].trim()) ?? ''
      default: return original
    }
  })
}

export function resolveOrder(settings: ChatPreset['settings'], characterId?: string | number) {
  // Exclude the retired Wave switch from both the editor and saved preset runs.
  return presetOrder(settings, characterId).filter(row => row.identifier !== 'wave-extra-options')
}

function presetOrder(settings: ChatPreset['settings'], characterId?: string | number) {
  const order = rows(settings.prompt_order)
  const groups = order.filter(item => Array.isArray(item.order))
  if (groups.length) {
    const byId = (id: string | number) => groups.find(group => String(group.character_id) === String(id))
    const selected = byId(characterId ?? 100001) ?? byId(100001) ?? groups.at(-1)!
    return rows(selected.order)
  }
  if (order.length) return order
  const extra = rows(settings.prompts).filter(p => typeof p.identifier === 'string' && !defaultOrder.includes(p.identifier))
  return [...defaultOrder.map(identifier => ({ identifier })), ...extra] as Record<string, unknown>[]
}

function role(value: unknown): Role {
  if (value === 1 || value === 'user') return 'user'
  if (value === 2 || value === 'assistant') return 'assistant'
  return 'system'
}

const encoder = new TextEncoder()
// Conservative for byte-level tokenizers. Supply a model-specific counter for a tighter budget.
function estimate(message: PromptMessage) {
  return encoder.encode(message.content).length + 4
}

function prepareContext(options: AssembleOptions) {
  const { preset: { settings }, variables = {}, countTokens = estimate } = options
  const expand = (text: string) => replaceMacros(text, options)
  const size = Number(settings.openai_max_context ?? settings.max_context ?? settings.context_length ?? settings.max_length)
  const historyBudget = Math.floor((Number.isFinite(size) && size > 0 ? size : 4096) * .8)
  const history: PromptMessage[] = []
  let historyTokens = 0
  for (let i = options.history.length - 1; i >= 0; i--) {
    const source = options.history[i]
    const message = { role: source.role, content: expand(source.content) }
    const cost = Math.ceil(countTokens(message))
    if (!Number.isFinite(cost) || cost < 0) throw new RangeError('历史消息的 token 数无效')
    if (cost + historyTokens > historyBudget) break
    historyTokens += cost
    history.push(message)
  }
  history.reverse()
  const input = expand(options.userInput)
  const matchedEntries = options.matches ?? scanLorebooks(options.lorebooks, input, {
    history: history.map(message => message.content), expand,
    activeLorebookIds: options.activeLorebookIds, maxDepth: options.maxDepth, random: options.random,
  })
  return { settings,variables,expand,historyBudget,history,historyTokens,input,matchedEntries,countTokens }
}

export function matchPromptEntries(options: AssembleOptions) {
  return prepareContext(options).matchedEntries
}

export function assemblePrompt(options: AssembleOptions) {
  const context = prepareContext(options)
  const { settings,variables,expand,historyBudget,history,input,matchedEntries,countTokens } = context
  let { historyTokens } = context
  const order = resolveOrder(settings, options.characterId)
  const prompts = new Map(rows(settings.prompts).map(p => [p.identifier, p]))
  const { flags } = waveNarrative(order, prompts)
  const messages: PromptMessage[] = []
  const meter = options.monitor && contextMeter(options.monitor)
  const atDepth: { message: PromptMessage; depth: number; order: number }[] = []
  const outlets = new Map<string, string[]>()
  const world = new Map<number, PromptMessage[]>()
  const bundled = new Set<PromptMessage>()
  for (const match of matchedEntries) {
    const { entry, score } = match
    if (!entry.content?.trim()) continue
    if (match.bookId === identityBookId) {
      const message: PromptMessage = { role: 'system', content: entry.content }
      messages.push(message)
      meter?.opening(message)
      continue
    }
    const position = entry.position ?? 0
    const message = { role: role(entry.role), content: expand(entry.content!) }
    meter?.world(message,match)
    if (match.bookId === options.budgetBookId && position !== 7) bundled.add(message)
    if (position === 4) {
      atDepth.push({ message, depth: entry.depth ?? 4, order: score })
    } else if (position === 7) {
      const name = entry.outletName ?? ''
      if (!outlets.has(name)) outlets.set(name, [])
      outlets.get(name)!.push(message.content)
    } else {
      if (!world.has(position)) world.set(position, [])
      world.get(position)!.push(message)
    }
  }

  let historyIndex = -1
  const expandPreset = presetExpander(options, options.random ?? Math.random)
  const inserted = new Set<string>()
  function insertWorld(...positions: number[]) {
    for (const key of positions) {
      messages.push(...(world.get(key) ?? []))
      world.delete(key)
    }
  }
  const hasExamples = order.some(item => item.identifier === 'dialogueExamples' && item.enabled !== false)
  for (const item of order) {
    const id = item.identifier
    if (typeof id !== 'string' || inserted.has(id)) continue
    const prompt = prompts.get(id)
    if ((flags.get(id) ?? item.enabled ?? prompt?.enabled) === false) continue
    inserted.add(id)
    if (id === 'chatHistory') {
      historyIndex = messages.length
      continue
    }
    if (id === 'worldInfoBefore') { insertWorld(0, 2); continue }
    if (id === 'worldInfoAfter') {
      insertWorld(1, 3)
      if (!hasExamples) insertWorld(5, 6)
      continue
    }
    if (id === 'dialogueExamples') insertWorld(5)
    const raw = prompt?.content || item.content || settings[id] || settings[fields[id]] || (id === 'main' && settings.system_prompt)
    if (typeof raw === 'string' && raw.trim()) {
      const template = id === 'jailbreak' ? raw.replace('行动选项每个编号独占一行。', '') : raw
      const content = expandPreset(template).replace(/\{\{outlet::([^{}]+)\}\}/gi, (_, name: string) => outlets.get(name.trim())?.join('\n') ?? '')
      if (!content.trim()) continue
      const message = { role: role(item.role ?? prompt?.role), content }
      if (meter && !meter.preset(message,id,String(prompt?.name || id),raw)) continue
      if (prompt?.injection_position === 1) {
        atDepth.push({ message, depth: Number(prompt.injection_depth ?? 4), order: Number(prompt.injection_order ?? 100) })
      } else messages.push(message)
    }
    if (id === 'dialogueExamples') insertWorld(6)
  }
  if (historyIndex < 0 && !order.some(item => item.identifier === 'chatHistory')) historyIndex = messages.length
  if (historyIndex >= 0) {
    const chat = [...history]
    // Insert shallow entries first so deeper positions refer to the original history.
    for (const item of atDepth.sort((a, b) => a.depth - b.depth || b.order - a.order)) {
      chat.splice(Math.max(0, history.length - Math.max(0, item.depth)), 0, item.message)
    }
    messages.splice(historyIndex, 0, ...chat)
  } else historyTokens = 0

  // Presets without a world/history slot must not silently drop matched built-in rules.
  const placed = new Set(messages)
  for (const message of bundled) if (!placed.has(message)) messages.push(message)

  const memory = options.memory?.(historyBudget / 8)
  if (memory) messages.push({ role: 'system', content: memory })
  const tailStart = messages.length
  // Append only after lore matching, macro expansion and history assembly.
  if (input) messages.push({ role: 'user', content: options.diceReceipt ? input + '\n\n' + options.diceReceipt : input })
  if (options.dicePrompt) messages.push({ role: 'system', content: options.dicePrompt })
  if (options.pinnedContext) messages.push({ role: 'system', content: options.pinnedContext })
  if (options.inventoryMessage) messages.push({ role: 'system', content: options.inventoryMessage })
  messages.push({ role: 'system', content: '[当前变量状态]\n' + JSON.stringify(variables) +
    (options.variableGuide ? '\n' + options.variableGuide : '') +
    '\n\n[输出格式]\n' + expand(options.formatPrompt?.trim() || defaultFormat) })
  // Only history is expendable. If fixed content alone exceeds the estimate,
  // report it instead of silently deleting rule entries or blocking the request.
  let contextWarning = ''
  const limit = Math.round(historyBudget / .8)
  const reserve = Number(settings.openai_max_tokens ?? settings.max_tokens) || Math.floor(limit * .1)
  const tail = new Set(messages.slice(tailStart))
  let historyRemaining = historyIndex < 0 ? 0 : historyBudget
  if (options.budgetBookId && (bundled.size || memory)) {
    const historySet = new Set(history)
    const fixed = messages.reduce((n, m) => n + (historySet.has(m) ? 0 : countTokens(m)), 0)
    const remaining = limit - reserve - fixed
    historyRemaining = Math.min(historyRemaining,remaining)
    if (remaining < 0) contextWarning = '按保守估算，固定提示词和回复预留已超过预设上下文。已保留世界书，接口可能拒绝请求。'
    const omitted = new Set<PromptMessage>()
    for (const m of history) {
      if (historyTokens <= Math.max(0, remaining)) break
      omitted.add(m)
      historyTokens -= Math.ceil(countTokens(m))
    }
    for (let i = messages.length - 1; i >= 0; i--) if (omitted.has(messages[i])) messages.splice(i, 1)
  }
  const systemPrompt = messages.filter(m => m.role === 'system').map(m => m.content).join('\n\n')
  const promptChars = messages.reduce((n, message) => n + message.content.length, 0)
  const measured = meter?.finish(messages,history,options.history.length,limit,reserve,historyRemaining-historyTokens,tail)
  return { messages, matchedEntries, systemPrompt, historyBudget, historyTokens, contextWarning, promptChars, ...measured }
}
