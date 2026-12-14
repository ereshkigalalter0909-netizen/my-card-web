import { card, cardBookId, wavePresetId } from '../card/state'
import type { DifficultyLevel } from '../session'
import { adjudicate, forDifficulty, renderRule } from '../dice'
import { db, presetId, presetRow } from './database'
import type { ChatSession } from './chat'
import type { ChatPreset, Lorebook } from './importer'
import { assemblePrompt, type PromptMessage } from './prompt-assembler'
import type { Presets } from '../session'
import { publishedWorld } from './published'
import { memoryPrompt, summaryForNext } from './memory'

export interface PromptLibrary {
  books: Lorebook[]
  presets: ChatPreset[]
  activePresetId: string
  activeLorebookIds: string[]
  worldBook: boolean
}

const bundle = cardBookId + '/' + wavePresetId

let original: Lorebook | undefined
let defaultPreset: ChatPreset | undefined
async function activeBook(): Promise<Lorebook> {
  const release = await publishedWorld()
  const base = { id: cardBookId, name: card.bookName, updatedAt: 0 }
  if (release) return { ...base, name: card.bookName + ' · V' + release.version, entries: release.entries }
  original ??= { ...base, entries: JSON.parse((await import('../card/world.json?raw')).default) }
  return original
}

export async function loadPromptLibrary(): Promise<PromptLibrary> {
  const [book, wave] = await Promise.all([activeBook(), import('../card/preset.json?raw')])
  const preset = defaultPreset ??= { id: wavePresetId, name: '我即浪潮-1209-Résurrection', updatedAt: 0, settings: JSON.parse(wave.default) }
  return db.transaction('r', db.presets, db.settings, db.lorebooks, async () => {
    const books = [book, ...(await db.lorebooks.toArray()).filter(b => b.id !== cardBookId)]
    const presets = [preset]
    // Adopt this bundle once, without deleting earlier imports or changing saved floors.
    const configured = (await db.settings.get('promptBundle'))?.value === bundle
    let worldBook = true
    for (const item of await db.presets.toArray()) {
      if (configured && item.id === presetId && item.config) worldBook = item.config.worldBook
      if (!item.settings) continue
      if (item.id === wavePresetId) presets[0] = { ...preset, settings: item.settings }
      else presets.push({ ...item, settings: item.settings })
    }
    const active = (await db.settings.get('activePresetId'))?.value
    const ids = (await db.settings.get('activeLorebookIds'))?.value
    return {
      books, presets, worldBook,
      activePresetId: configured && presets.some(p => p.id === active) ? String(active) : wavePresetId,
      activeLorebookIds: configured && Array.isArray(ids) ? books.filter(b => ids.includes(b.id)).map(b => b.id) : [cardBookId],
    }
  })
}

export async function savePromptSettings(config: Presets, library: PromptLibrary) {
  await db.transaction('rw', db.presets, db.settings, async () => {
    const legacy = library.presets.find(p => p.id === presetId)
    await db.presets.put({ ...presetRow(config), settings: legacy?.settings })
    for (const preset of library.presets) {
      if (preset.id !== presetId && (preset.id !== wavePresetId || preset.updatedAt)) await db.presets.put(preset)
    }
    await db.settings.bulkPut([
      { key: 'promptBundle', value: bundle },
      { key: 'activePresetId', value: library.activePresetId },
      { key: 'activeLorebookIds', value: library.activeLorebookIds },
      { key: 'useCardBook', value: library.activeLorebookIds.includes(cardBookId) },
    ])
  })
}

export function sampling(settings: ChatPreset['settings']) {
  function read(...keys: string[]) {
    for (const key of keys) {
      const v = settings[key]
      if ((typeof v === 'number' || typeof v === 'string' && v.trim()) && Number.isFinite(Number(v))) return Number(v)
    }
  }
  return {
    temperature: read('temperature','temp_openai'), top_p: read('top_p','top_p_openai'),
    max_tokens: read('openai_max_tokens','max_tokens'), frequency_penalty: read('frequency_penalty','freq_pen_openai'),
    presence_penalty: read('presence_penalty','pres_pen_openai'),
  }
}

// The original card includes executable Tavern EJS and an incompatible MVU output
// protocol. Keep the source entries exportable, but send only static narrative text.
export function storyBook(book: Lorebook, difficulty: DifficultyLevel, fields: Record<string, string> = {}) {
  if (book.id !== cardBookId) return book
  const entries = forDifficulty(book.entries, difficulty).flatMap(entry => {
    const name = String(entry.comment)
    if (entry.difficultyCot || name === '<判定协议>') {
      if (entry.disable || /<script|==UserScript==/i.test(entry.content ?? '')) return []
      return [{ ...entry, content: renderRule(entry.content ?? '', fields) }]
    }
    if (/^(简单|困难|真实修仙|恶仙)难度/.test(name)) {
      return [{ ...entry, content: entry.content?.replace(/<%[\s\S]*?%>/g, '').trim() }]
    }
    if (entry.disable || /<%|<script|==UserScript==|<UpdateVariable>|\{\{(?:setvar|setglobalvar|getvar)::/i.test(entry.content ?? '') ||
        /mvu_update|变量列表|文风思考|^cot |^stat_data|🤜|✋/i.test(name)) return []
    return [entry]
  })
  return { ...book, entries }
}

export function assembleChatPrompt(chat: ChatSession, input: string, library: PromptLibrary, enabled = library.worldBook, split = false, inventoryMessage?: string, reroll = false) {
  const history: PromptMessage[] = []
  for (const { parsed } of chat.messages) {
    if (parsed.action !== null) history.push({ role: 'user', content: parsed.title })
    history.push({ role: 'assistant', content: parsed.maintext })
  }
  const { state, stats, difficulty } = chat.variables
  const roll = enabled && library.activeLorebookIds.includes(cardBookId)
    ? adjudicate(difficulty, input, chat.variables.cardData ?? { ...state }, reroll) : undefined
  const preset = library.presets.find(item => item.id === library.activePresetId) ?? library.presets[0]
  const summary = summaryForNext(chat)
  const format = split
    ? '只输出 <maintext>剧情正文</maintext> 和 <option>每行一个行动选项</option>，总结与变量另行处理。'
    : (preset.id === wavePresetId ? '正文只写在 <content> 与 </content> 之间。' : '正文只写在 <maintext> 与 </maintext> 之间。') +
      '正文后依次输出以下标签。' + (summary ? '' : '本轮不要输出总结。') +
      '\n<option>每行一个可选行动，给出两到四个</option>\n' + summary +
      '\n<vars>仅含变化字段的 JSON 对象，沿用当前变量的中文字段与嵌套结构，无变化填 {}</vars>'
  const result = assemblePrompt({
    preset, budgetBookId: cardBookId,
    dicePrompt: roll?.prompt,
    inventoryMessage,
    memory: budget => memoryPrompt(chat, input, budget),
    variableGuide: chat.variables.cardData ? '若剧情获得炼丹药材，请按名称写入「用户面板.持有物品」，类型为「草药」或「灵药」，同时记录品阶、作用及整数数量。' : undefined,
    lorebooks: library.books.map(book => storyBook(book, difficulty, roll?.fields)), activeLorebookIds: enabled ? library.activeLorebookIds : [],
    userName: state.用户面板.姓名, characterName: chat.variables.cardData ? card.name : '苍玄界', userInput: input, history,
    formatPrompt: format,
    variables: chat.variables.cardData ? { ...chat.variables.cardData, 难度: difficulty } : { ...state, ...stats, 难度: difficulty },
  })
  return { ...result, roll, summary, presetName: preset.name, sampling: sampling(preset.settings) }
}
