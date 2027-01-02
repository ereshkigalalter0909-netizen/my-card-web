import { playerUpdateRules, playerVariableGuide } from '../playerVariables'
import { clockFor, openingScene, type ChatSession } from './chat'
import { guide } from '../chronicle'
import { lifeLore, vitality } from '../calendar'
import { scenePatch, validScene } from '../environment'
import { runScripts, type ScriptJob } from './tavern'
import { deepMerge } from './stream-parser'
import { waveOptions } from './wave-tools'
import { customStyleText, setCustomStyleText } from './wave-style'
import { booksForIdentity, openingRules, identityBookId, outline } from '../identity'
import { card, cardBookId, wavePresetId, wavePresetName } from '../card/state'
import type { DifficultyLevel } from '../session'
import { adjudicate, forDifficulty, renderRule } from '../dice'
import { db, presetId, presetRow } from './database'
import type { ChatPreset, Lorebook } from './importer'
import { assemblePrompt, matchPromptEntries, resolveOrder, type AssembleOptions, type PromptMessage } from './prompt-assembler'
import type { Presets } from '../session'
import { currentCultivation } from './cultivation'
import { publishedWorld } from './published'
import { memoryPrompt, summaryForNext } from './memory'
import { characterPrompt } from './character-memory'
import { activeCompanions } from './companions'
import { characterName, uniqueCharacterNames } from './character-panels'
import { scheduleBook, stageFor, type Selection } from './scheduler'
import { selectSceneContext } from './context-policy'
import { contextCost } from './context-report'

export interface PromptLibrary {
  books: Lorebook[]
  presets: ChatPreset[]
  activePresetId: string
  activeLorebookIds: string[]
  worldBook: boolean
}

const bundle = cardBookId + '/' + wavePresetId
const previousWaves = ['wave-1228-sexuelle', 'wave-1214-clarte', 'wave-1209-resurrection']

// Keep the previous preset selectable. Carry over player preferences, never old prompt bodies.
export function upgradeWave(current: ChatPreset, previous: ChatPreset): ChatPreset {
  const settings = structuredClone(current.settings)
  for (const key of ['temperature','top_p','openai_max_context','openai_max_tokens',
    'frequency_penalty','presence_penalty','function_calling','wave_output','web_context_engine']) {
    if (Object.hasOwn(previous.settings,key)) settings[key] = previous.settings[key]
  }
  const old = new Map(resolveOrder(previous.settings).map(row => [row.identifier,row.enabled]))
  // Compare the whole group so the new defaults don't enable a second style.
  const from1209 = previous.id === 'wave-1209-resurrection'
  const defaultRestate = from1209 && old.get('wave-restate-on') === true &&
    old.get('wave-restate-off') === false && old.get('wave-restate-expand') === false
  const legacy = from1209 || previous.id === 'wave-1214-clarte'
  const defaultStyle = legacy && old.get('wave-style-adaptive') === true &&
    ![...old].some(([key,on]) => on && String(key).startsWith('wave-style-') && key !== 'wave-style-adaptive')
  const defaultIntimacy = legacy && old.get('wave-intimacy-gentle') === false && old.get('wave-intimacy-conquest') === false
  for (const row of resolveOrder(settings)) {
    const key = String(row.identifier)
    if (from1209 && (key === 'wave-timebar' || key === 'wave-extra-weather')) continue
    if (defaultRestate && key.startsWith('wave-restate-')) continue
    if (defaultStyle && key.startsWith('wave-style-')) continue
    if (defaultIntimacy && key === 'wave-intimacy-gentle') continue
    const enabled = old.get(key)
    if (typeof enabled === 'boolean') row.enabled = enabled
  }
  const custom = customStyleText(previous.settings)
  return { ...current, settings: custom ? setCustomStyleText(settings, custom) : settings, updatedAt: previous.updatedAt || Date.now() }
}

let original: Lorebook | undefined
let defaultPreset: ChatPreset | undefined
export async function activeBook(): Promise<Lorebook> {
  const release = await publishedWorld()
  const base = { id: cardBookId, name: card.bookName, updatedAt: 0 }
  if (release) return { ...base, name: card.bookName + ' · V' + release.version, entries: currentCultivation(release.entries) }
  original ??= { ...base, entries: JSON.parse((await import('../card/world.json?raw')).default) }
  return original
}

export async function loadPromptLibrary(): Promise<PromptLibrary> {
  const [book, wave] = await Promise.all([activeBook(), import('../card/preset.json?raw')])
  const preset = defaultPreset ??= { id: wavePresetId, name: wavePresetName, updatedAt: 0, settings: JSON.parse(wave.default) }
  return db.transaction('r', db.presets, db.settings, db.lorebooks, async () => {
    const books = [book, ...(await db.lorebooks.toArray()).filter(b => b.id !== cardBookId)]
    const presets: ChatPreset[] = [preset]
    // Adopt this bundle once, without deleting earlier imports or changing saved floors.
    const savedBundle = (await db.settings.get('promptBundle'))?.value
    const upgrading = previousWaves.find(id => savedBundle === cardBookId + '/' + id)
    const configured = !!upgrading || savedBundle === bundle
    let worldBook = true
    for (const item of await db.presets.toArray()) {
      if (configured && item.id === presetId && item.config) worldBook = item.config.worldBook
      if (!item.settings) continue
      if (item.id === wavePresetId) presets[0] = { ...preset, settings: item.settings, updatedAt: item.updatedAt }
      else presets.push({ ...item, settings: item.settings })
    }
    if (upgrading && presets[0] === preset) {
      const previous = presets.find(p => p.id === upgrading) ??
        (upgrading === 'wave-1214-clarte' && presets.find(p => p.id === 'wave-1209-resurrection'))
      if (previous) presets[0] = upgradeWave(preset,previous)
    }
    const savedActive = (await db.settings.get('activePresetId'))?.value
    const active = upgrading && savedActive === upgrading ? wavePresetId : savedActive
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

// The synchronous inspection path can resolve dice bindings without starting a worker.
export function storyBook(book: Lorebook, difficulty: DifficultyLevel, fields: Record<string, string> = {}, opening?: ChatSession['messages'][number]) {
  if (book.id !== cardBookId) return book
  // 以开局快照为准，兼容仍写着人仙境的剧情条目，保留老存档原设定。
  const villageSeal = opening?.parsed.title === '失忆村医' && opening.variablesAfter.state.在场人物.some(
    p => p.姓名 === '古月阴荒' && p.威胁等级?.includes('被绝对封印的大罗金仙后期'))
  const entries = forDifficulty(currentCultivation(book.entries), difficulty).map(entry => {
    if (entry.comment === '[mvu_update]变量更新规则' && entry.content) {
      return { ...entry, content: playerUpdateRules(entry.content) }
    }
    if (villageSeal && entry.comment === '古月阴荒剧情' && entry.content?.includes('被腐朽天道种下封印的人仙境九品蛊尊')) {
      return { ...entry, content: entry.content.replace('被腐朽天道种下封印的人仙境九品蛊尊', '被腐朽天道种下封印的大罗金仙后期九品蛊尊')
        .replace('她顺势冲破人仙桎梏', '她顺势冲破大罗金仙桎梏') }
    }
    if (entry.content?.trimStart().startsWith('境界战力总览') && !entry.content.includes('苍玄历·境界寿元')) {
      return { ...entry, content: entry.content + '\n\n' + lifeLore }
    }
    if (!entry.content || entry.disable || !fields.curDiff ||
        !(entry.difficultyCot || entry.comment === '<判定协议>')) return entry
    return { ...entry, content: renderRule(entry.content, fields) || entry.content }
  })
  return { ...book, entries }
}

function pinnedContext(chat: ChatSession) {
  if (!chat.pinnedCharacters?.length) return
  const records = uniqueCharacterNames(chat.pinnedCharacters).map(name => {
    function find(state: ChatSession['variables']['state']) {
      const bond = state.角色面板.find(p => characterName(p.姓名) === name)
      const present = state.在场人物.find(p => characterName(p.姓名) === name)
      const trace = state.世界定位.区域人物.find(p => characterName(p.姓名) === name)
      if (bond || present || trace) return {姓名:name, 羁绊:bond, 人物资料:present, 踪迹:trace}
    }
    const current = find(chat.variables.state)
    if (current) return current
    for (let i = chat.messages.length - 1; i >= 0; i--) {
      const prior = find(chat.messages[i].variablesAfter.state)
      if (prior) return {姓名:name, 历史记录:prior}
    }
    return {姓名:name}
  })
  return '【红尘标记】仅供保持人物设定与羁绊连续。标记不代表在场，不据此安排出场或复活。状态以当前变量为准。\n' +
    JSON.stringify(records)
}

import { creationGuide } from '../training'
function optionsFor(chat: ChatSession, input: string, library: PromptLibrary, enabled = library.worldBook, split = false, inventoryMessage?: string, reroll = false, live = false) {
  const history: PromptMessage[] = []
  for (const [index, { parsed }] of chat.messages.entries()) {
    if (parsed.action !== null) history.push({ role: 'user', content: parsed.title })
    history.push({ role: 'assistant', content: index === 0 ? openingScene(chat).maintext : parsed.maintext })
  }
  const { state, stats, difficulty } = chat.variables
  const clock = clockFor(chat)
  const roll = enabled && library.activeLorebookIds.includes(cardBookId)
    ? adjudicate(difficulty, input, chat.variables.cardData ?? { ...state }, reroll) : undefined
  const preset = library.presets.find(item => item.id === library.activePresetId) ?? library.presets[0]
  const summary = summaryForNext(chat)
  const wave = waveOptions(preset.settings)
  const format = '由玩家自由决定行动，不要列出行动选项。' + (split
    ? '只输出 <maintext>剧情正文</maintext>，总结与变量另行处理。'
    : (wave ? '正文只写在 <content> 与 </content> 之间。' : '正文只写在 <maintext> 与 </maintext> 之间。') +
      '正文后依次输出以下标签。' + (summary ? '\n' + summary : '本轮不要输出总结。') +
      '\n<vars>仅含变化字段的 JSON 对象，沿用当前变量的中文字段与嵌套结构，无变化填 {}</vars>')
  const ids = enabled ? library.activeLorebookIds : []
  const rules = chat.identity && [
    '开局：' + chat.messages[0].parsed.title + ' · 难度：' + difficulty,
    chat.openingRules || openingRules(chat.identity),
    creationGuide(chat.identity.build, chat.variables.cardData, input),
  ].filter(Boolean).join('\n')
  const lorebooks = booksForIdentity(library.books.map(book => storyBook(book, difficulty, live ? undefined : roll?.fields, chat.messages[0])),
    cardBookId, chat.identity && clock ? { ...chat.identity, age: vitality(clock, state.用户面板.修为境界).age } : chat.identity, !ids.includes(cardBookId), rules)
  const options: AssembleOptions = {
    preset, budgetBookId: cardBookId,
    dicePrompt: roll?.prompt, diceReceipt: roll?.receipt,
    pinnedContext: pinnedContext(chat), inventoryMessage,
    memory: budget => memoryPrompt(chat, input, budget),
    variableGuide: chat.variables.cardData ? playerVariableGuide + '\n' + '若剧情获得炼丹药材，请按名称写入「用户面板.持有物品」，类型为「草药」或「灵药」，同时记录品阶、作用、整数数量与年份（正整数年），同名不同年份用「药名（100年）」等分开记载。\n' +
      '在场人物以姓名为键。普通NPC另在本人条目记录性别（男或女）与身份（具体职业，如商铺伙计、酒楼掌柜），未知留空，不改姓名键。初遇或有变化时，按本轮实际剧情补记境界、年龄（已知实岁整数）、服装、想法、当前状态与对玩家态度。想法仅记录本人当下所想。未知项留空，不把外表年龄当实岁。离场移除，不为推演补写离场人物。年表参考已计入过去岁月，勿重复累加。\n' +
      guide(clock!, chat.variables.cardData, input) : undefined,
    lorebooks, activeLorebookIds: chat.identity ? [...new Set([...ids, identityBookId, cardBookId])] : ids,
    userName: chat.identity?.name ?? state.用户面板.姓名, characterName: chat.variables.cardData ? card.name : '苍玄界', userInput: input, history,
    formatPrompt: roll ? '当前环境由网页独立判定，不要在变量中输出当前环境。保留变量更新规则，输出以此处网页格式为准，不另输出 UpdateVariable 或 JSONPatch。\n' + format : format,
    variables: chat.variables.cardData ? { ...chat.variables.cardData, 难度: difficulty } : { ...state, ...stats, 难度: difficulty },
  }
  return { options, roll, summary, presetName: preset.name, sampling: sampling(preset.settings), wave,
    builtInPreset:preset.id === wavePresetId, split }
}

export function assembleChatPrompt(...args: Parameters<typeof optionsFor>) {
  const {options,...info} = optionsFor(...args)
  return { ...assemblePrompt(options), ...info }
}

export async function prepareChatPrompt(chat: ChatSession, input: string, library: PromptLibrary, enabled = library.worldBook,
    split = false, inventoryMessage?: string, reroll = false, signal?: AbortSignal, legacy = false) {
  const base = optionsFor(chat,input,library,enabled,split,inventoryMessage,reroll,true)
  const result = await prepareOnce(chat,input,library,enabled,base,signal,legacy)
  if (!result.dispatchFailed) return result
  const fallback = await prepareOnce(chat,input,library,enabled,base,signal,true)
  fallback.scriptErrors.unshift('前端调度异常，已回退到世界书脚本', ...result.scriptErrors)
  return fallback
}

async function prepareOnce(chat: ChatSession, input: string, library: PromptLibrary, enabled: boolean,
    base: ReturnType<typeof optionsFor>, signal: AbortSignal | undefined, legacy: boolean) {
  const {options:originalOptions,...info} = base
  const options = {...originalOptions}
  const original = options.lorebooks.find(b => b.id === cardBookId)
  const {state} = chat.variables
  const dispatch = original && !legacy && enabled && library.activeLorebookIds.includes(cardBookId)
    ? scheduleBook(original,input,options.history.at(-1)?.content ?? '',state.世界定位.当前界域,state.MudShooter的小卖部.已激活系统,activeCompanions(chat))
    : undefined
  if (dispatch) options.lorebooks = options.lorebooks.map(b => b === original ? dispatch.book : b)
  const matches = matchPromptEntries(options)
  if (chat.identity && !matches.some(m => m.bookId === cardBookId && outline(m.entry) === chat.identity?.route)) {
    throw new Error('当前世界书缺少「' + chat.identity.route + '」对应的剧情大纲，请联网刷新世界书后重试。')
  }
  const job: ScriptJob = {
    schedule:dispatch?.schedule,
    items: [], book: [], dice: info.roll?.dice ?? {}, after: false,
    state: chat.variables.cardData ?? options.variables ?? {},
    history: [...options.history, {role:'user',content:input}],
  }
  const events: ScriptJob['items'] = []
  const indices: number[] = []
  matches.forEach(({bookId,entry},index) => {
    if (bookId !== cardBookId) return
    const source = entry.content ?? ''
    const stage = dispatch && stageFor(entry)
    const item: ScriptJob['items'][number] = {source,stage,environment:Number(entry.uid) === 210,name:String(entry.comment || entry.uid)}
    if (source.includes('==UserScript==')) events.push(item)
    else if (stage || source.includes('<%')) { indices.push(index); job.items.push(item); return }
    else return
    matches[index] = {...matches[index],entry:{...entry,content:''}}
  })
  const pins = enabled && library.activeLorebookIds.includes(cardBookId) ? uniqueCharacterNames(chat.pinnedCharacters) : []
  for (const name of pins) job.items.push({source:'', name:'红尘标记 · ' + name, pinnedName:name})
  if (job.items.length || events.length) {
    for (const e of options.lorebooks.find(b=>b.id === cardBookId)?.entries ?? []) {
      if (chat.identity && e.disable && outline(e)) continue
      if (e.comment && e.content) job.book.push([String(e.comment).trim(),e.content])
    }
  }
  const pre = await runScripts(job,signal)
  indices.forEach((index,i) => {
    const match = matches[index]
    matches[index] = {...match,entry:{...match.entry,content:pre.outputs[i]}}
  })
  const builtIn = options.lorebooks.find(book => book.id === cardBookId)
  pins.forEach((name, i) => {
    const fallback = builtIn?.entries.find(e => e.character === name || e.comment === name || String(e.comment ?? '').endsWith('-' + name))
    const plain = fallback?.content ?? ''
    const content = pre.outputs[indices.length + i]?.trim() ||
      (dispatch || plain.includes('<%') || plain.includes('==UserScript==') ? '' : plain.trim())
    if (!content || matches.some(m => m.entry.content?.includes(content))) return
    matches.push({bookId:cardBookId, score:100, depth:0, matchedKeywords:[name],
      entry:{comment:'红尘标记 · ' + name, content, role:'system', position:0}})
  })
  pre.patch = scenePatch(pre.patch)
  const dispatchFailed = !!dispatch && indices.some((index,i) => stageFor(matches[index].entry) &&
      pre.errors.some(error => error.startsWith(job.items[i].name + ' · ')))
  const smart = !!(dispatch && chat.variables.cardData && !pre.errors.length &&
    (options.preset.settings.web_context_engine ?? info.builtInPreset) === true)
  const deferred = smart ? selectSceneContext(matches,{
    bookId:cardBookId, data:chat.variables.cardData!, input, previous:options.history.at(-1)?.content ?? '',
    mode:[info.roll?.fields.curMode,info.roll?.fields.curIntent].join(' '),
  }) : []
  for (const name of dispatch?.deferred ?? []) deferred.push({name,reason:'本轮未命中目录条件',tokens:0})
  options.monitor = {smart,bookId:cardBookId,trimNoise:smart && info.builtInPreset,
    selections:pre.breakdown ?? [],deferred,auxiliaryHistory:info.split ? (info.summary ? 8 : 2) : undefined}
  // Matching still uses the original scan window. Only expand the history budget for narration.
  if (smart) options.countTokens = contextCost
  const breakdown: Selection[] = [...(pre.breakdown ?? [])]
  if (dispatch && matches.some(({bookId,entry}) => bookId === cardBookId && stageFor(entry) && entry.content?.includes('馋影'))) {
    const identity = '【人物同一性】馋影即饕雪，姜雪柔为其化名。三名共用同一人物面板、好感和记忆，不可重复登场。设定冲突以饕雪为准，当前状态以存档为准。'
    options.pinnedContext = [options.pinnedContext, identity].filter(Boolean).join('\n')
  }
  const companions = breakdown.filter(row => row.reason === '随行角色').map(row => row.name)
  if (companions.length) {
    const context = '【随行角色】' + companions.join('、') + '。随主角同行，可跨界。具体在场、见闻及行动以本轮剧情为准，不据此引入原属地区或其他人物。'
    options.pinnedContext = [options.pinnedContext, context].filter(Boolean).join('\n')
  }
  for (const {bookId,entry,matchedKeywords,depth} of matches) {
    if (!entry.content?.trim() || (dispatch && bookId === cardBookId && stageFor(entry))) continue
    const reason = matchedKeywords.length ? (depth ? '递归匹配' : '关键词') + ' · ' + matchedKeywords.join('、') :
      dispatch && /丹方$|^蛊修名录$/.test(String(entry.comment)) ? '本轮相关' : '常驻或模板'
    breakdown.push({name:String(entry.comment || entry.uid || '未命名条目'),reason,chars:entry.content.length})
  }
  if (dispatch && chat.memoryEnabled !== false) {
    const loaded = new Set(breakdown.filter(row=>row.character).map(row=>row.name))
    options.memory = budget => memoryPrompt(chat,input,budget,bytes=>{
      const past = characterPrompt(chat,loaded,dispatch.schedule.aliases,bytes)
      if (past) breakdown.push({name:'人物旧忆',reason:'在场或随行且已加载设定',chars:past.length})
      return past
    })
  }
  const result = assemblePrompt({...options,matches,
    variables:deepMerge(options.variables ?? {},pre.patch)})
  return { ...result, ...info, dispatchFailed, scriptPatch:pre.patch, scriptErrors:pre.errors,
    breakdown:breakdown.sort((a,b)=>b.chars-a.chars),
    scriptInfo: (dispatch ? '前端调度 · ' : '') + '模板 ' + indices.length + ' 条 · 回复后脚本 ' + events.length + ' 条',
    complete: (state: ScriptJob['state'], content: string) => runScripts({...job,after:true,items:events,state,
      history:[...job.history,{role:'assistant',content}]},signal),
  }
}

export async function initializeScene(chat: ChatSession, library: PromptLibrary) {
  const state = chat.variables.cardData
  if (!state || validScene(state.当前环境) || !library.worldBook || !library.activeLorebookIds.includes(cardBookId)) return chat
  const entry = library.books.find(b=>b.id===cardBookId)?.entries.find(e=>Number(e.uid)===210)
  if (!entry?.content || entry.disable || entry.excluded || !entry.content.includes('==UserScript==')) return chat
  const result = await runScripts({
    items:[{environment:true,name:'当前环境',source:entry.content}],book:[],state,dice:{},after:true,opening:true,
    history:[{role:'assistant',content:openingScene(chat).maintext}],
  })
  if (result.errors.length) throw Error(result.errors[0])
  const env = result.patch.当前环境
  if (!validScene(env)) return chat
  const variables = {...chat.variables,cardData:{...state,当前环境:env}}
  return {...chat,variables,messages:[{...chat.messages[0],variablesAfter:structuredClone(variables)},...chat.messages.slice(1)]}
}
