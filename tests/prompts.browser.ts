import { exportLorebook, exportPreset, importLorebook, importPreset } from '../src/sillytavern/importer'
import { scanLorebooks } from '../src/sillytavern/lorebook-engine'
import { assemblePrompt, replaceMacros } from '../src/sillytavern/prompt-assembler'
import { exportBackupJSON, importAllData, SillyTavernWebDB } from '../src/sillytavern/database'

export async function testPrompts() {
  let checks = 0
  function check(ok: boolean, message: string) {
    if (!ok) throw new Error(message)
    checks++
  }
  const raw = {
    name: '测试', settings: { recursive_scanning: true, case_sensitive: false }, custom: { tag: 3 },
    entries: {
      3: { uid: 3, key: ['Start'], content: 'bridge', position: 0, extension: { keep: 'yes' }, caseSensitive: null },
      5: { uid: 5, key: ['third'], content: 'last', position: 1 },
      7: { uid: 7, key: ['last'], content: 'Start', position: 1 },
      8: { uid: 8, disable: true, constant: true, content: '禁用' },
    },
  }
  const book = importLorebook('\uFEFF' + JSON.stringify(raw))
  const other = importLorebook({ entries: { 3: { uid: 3, key: ['bridge'], content: 'third', position: 1 } } })
  check(JSON.stringify(exportLorebook(book)) === JSON.stringify(raw), 'sparse keys / disabled / extensions')
  const books = [other, book]
  const found = scanLorebooks(books, 'START')
  check(found.map(m => m.depth).join() === '0,1,2', 'three rounds in reverse book order')
  check(scanLorebooks(books, 'start', { maxDepth: 10 }).length === 4, 'cycle and disabled')
  check(scanLorebooks(books, 'start', { activeLorebookIds: [book.id] }).length === 1, 'only active')
  check(scanLorebooks(books, 'start', { activeLorebookIds: [] }).length === 0, 'all inactive')
  check(scanLorebooks([{ ...book, recursiveScanning: false }, other], 'start').length === 1, 'recursion off')
  const logic = ['and_any', 'not_all', 'not_any', 'and_all']
  const cases = ['p', 'p a', 'p a b', 'a b']
  const expected = ['0110', '1100', '1000', '0010']
  for (let i = 0; i < logic.length; i++) {
    for (const mode of [logic[i], i]) {
      const test = importLorebook({ entries: [{ key: ['p', 'z'], keysecondary: ['a', 'b'], selective: true, selectiveLogic: mode, content: 'x' }] })
      check(cases.map(text => scanLorebooks([test], text).length).join('') === expected[i], 'logic ' + mode)
    }
  }
  const whole = importLorebook({ settings: { match_whole_words: true, case_sensitive: true }, entries: [
    { key: ['C++'], content: 'a' }, { key: ['世界'], content: 'b' }, { key: ['Fox'], content: 'c', caseSensitive: false },
    { key: ['仙'], content: 'd', matchWholeWords: false },
  ] })
  check(scanLorebooks([whole], 'c++ 狐世界 FOX 仙人').map(m => m.entry.content).join() === 'c,d', 'Unicode boundaries')
  check(scanLorebooks([whole], 'C++，世界！foxes').map(m => m.entry.content).join() === 'a,b', 'literal punctuation')
  let rolls = 0
  const luck = importLorebook({ entries: [
    { constant: true, probability: 0, content: 'no' },
    { constant: true, probability: 0, useProbability: false, content: 'yes' },
    { key: ['yes'], probability: 50, content: 'fail' },
    { key: ['yes'], content: 'x', excludeRecursion: true },
    { key: ['yes'], content: 'extra', preventRecursion: true },
    { key: ['extra'], content: 'bad' },
  ] })
  const hits = scanLorebooks([luck], '', { random: () => { rolls++; return .5 } })
  check(rolls === 1 && hits.map(hit => hit.entry.content).join() === 'yes,extra', 'single probability draw and recursion flags')
  check(scanLorebooks([luck], '', { random: () => .499 }).some(m => m.entry.content === 'fail'), 'probability success')

  const original = {
    temp_openai: .7, openai_max_context: 10, extensions: { custom: true },
    prompts: [{ identifier: 'main', content: '{{user}}/{{char}}/{{点数}}' },
      { identifier: 'end', content: 'end', role: 'assistant' }, { identifier: 'skip', content: 'bad' }],
    prompt_order: [{ character_id: 100001, order: ['worldInfoBefore', 'main', 'skip', 'chatHistory', 'end', 'worldInfoAfter']
      .map(identifier => ({ identifier, enabled: identifier !== 'skip' })) }, { character_id: 9, order: [{ identifier: 'end' }] }],
  }
  const preset = importPreset(JSON.stringify(original))
  check(JSON.stringify(exportPreset(preset)) === JSON.stringify(original), 'native preset roundtrip')
  const opts = {
    preset, lorebooks: books, userName: '$&陆', characterName: '仙', variables: { 点数: 0, a: { b: false } },
    history: ['x', '1234', '5678'].map(content => ({ role: 'assistant' as const, content })),
    userInput: 'start', formatPrompt: 'fmt {{a.b}}', countTokens: (m: { content: string }) => m.content.length,
  }
  const result = assemblePrompt(opts)
  check(result.historyBudget === 8 && result.historyTokens === 8, 'exact 80 percent')
  check(result.messages.slice(0, -1).map(m => m.content).join('|') === 'bridge|$&陆/仙/0|1234|5678|end|third|last|start', 'nested order and positions')
  check(result.messages[4].role === 'assistant' && result.messages.at(-1)!.content.endsWith('fmt false'), 'roles and tail')
  check(result.messages.at(-1)!.content.includes('"点数":0'), 'variables')
  check(assemblePrompt({ ...opts, characterId: 9 }).messages[0].content === 'end', 'character override')
  check(replaceMacros('{{a.b}} {{unknown}} {{user}}', opts) === 'false {{unknown}} $&陆', 'literal macro substitution')
  const flat = importPreset({ prompts: original.prompts, prompt_order: [{ identifier: 'end' }, { identifier: 'chatHistory', enabled: false }] })
  check(assemblePrompt({ ...opts, preset: flat }).messages.length === 3, 'disabled history')
  check(assemblePrompt({ ...opts, history: [{ role: 'user', content: '{{user}}{{user}}{{user}}' }] }).historyTokens === 0, 'macro overflow')
  const deep = importLorebook({ entries: [{ constant: true, content: 'D', position: 4, role: 1, depth: 1 }] })
  const depth = assemblePrompt({ ...opts, lorebooks: [deep] })
  check(depth.messages[2].content === 'D' && depth.messages[2].role === 'user', 'depth injection')
  for (const invalid of [() => importLorebook({}), () => importPreset(raw), () => importPreset({ prompt_order: [null] })]) {
    let rejected = false
    try { invalid() } catch { rejected = true }
    check(rejected, 'invalid input')
  }

  const db = new SillyTavernWebDB('PromptTest-' + crypto.randomUUID())
  try {
    await db.lorebooks.bulkAdd(books)
    await db.presets.add(preset)
    const json = await exportBackupJSON(db)
    await db.lorebooks.clear()
    await db.presets.clear()
    await importAllData(json, db)
    check(JSON.stringify((await db.presets.get(preset.id))?.settings) === JSON.stringify(original), 'backup preset')
    check(JSON.stringify(exportLorebook((await db.lorebooks.get(book.id))!)) === JSON.stringify(raw), 'backup book')
  } finally { await db.delete() }
  return { checks }
}
