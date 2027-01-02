import { card, cardBookId, wavePresetId, wavePresetName } from '../src/card/state'
import { createCardChat } from '../src/sillytavern/chat'
import { assembleChatPrompt, upgradeWave, type PromptLibrary } from '../src/sillytavern/library'
import { resolveOrder, assemblePrompt } from '../src/sillytavern/prompt-assembler'
import { importPreset } from '../src/sillytavern/importer'
import world from '../src/card/world.json?raw'
import wave from '../src/card/preset.json?raw'

export function testWave() {
  let checks = 0
  function check(value: unknown, label: string) {
    if (!value) throw new Error(label)
    checks++
  }
  const preset = { ...importPreset(wave), id: wavePresetId }
  const book = { id: cardBookId, name: card.bookName, updatedAt: 0, entries: JSON.parse(world) }
  const library: PromptLibrary = {
    activePresetId: preset.id, activeLorebookIds: [book.id], worldBook: true,
    books: [book], presets: [preset],
  }
  const chat = createCardChat(0, '困难', '听雪客')
  const before = assembleChatPrompt(chat, '听雨', library)
  const after = assembleChatPrompt(chat, '打开美食家系统，{{user}}、{{char}}、{{用户面板.灵力}}', library)
  check(book.name === '诸天_重置世界书_3.8' && book.entries.length === 319, '3.8 card')
  check(preset.name === wavePresetName && !('extensions' in preset.settings), 'clean built-in preset')
  check(resolveOrder(preset.settings).filter(r => r.enabled).length === 93, 'wave order')
  check(after.systemPrompt.includes('<character_motivation>'), 'motivation rule')
  check(after.systemPrompt.includes('当前文风：日系轻小说'), 'NewYear style applied')
  const old = {...preset,id:'wave-1209-resurrection',settings:{...preset.settings,temperature:.65,function_calling:false,wave_output:true,
    prompt_order:[{identifier:'wave-restate-on',enabled:false},{identifier:'wave-restate-off',enabled:true},
      {identifier:'wave-restate-expand',enabled:false},{identifier:'wave-timebar',enabled:true}]}}
  const upgraded = upgradeWave(preset,old)
  const enabled = (p: typeof preset,id:string)=>resolveOrder(p.settings).find(row=>row.identifier===id)?.enabled
  check(upgraded.settings.temperature===.65 && !upgraded.settings.function_calling && upgraded.settings.wave_output===true,'wave settings retained')
  check(enabled(upgraded,'wave-restate-off')===true && !enabled(upgraded,'wave-restate-expand'),'custom restatement retained')
  check(enabled(preset,'wave-restate-expand')===true && !enabled(upgraded,'wave-timebar'),'new defaults independent')
  const migrate1214 = (custom:boolean) => upgradeWave(preset, {
    ...preset, id:'wave-1214-clarte', updatedAt:123, settings:{ web_context_engine:false,
      prompt_order:[
        {identifier:'wave-style-adaptive',enabled:!custom},{identifier:'wave-style-light-novel',enabled:false},
        {identifier:'wave-style-xianxia',enabled:custom},{identifier:'wave-intimacy-gentle',enabled:false},
        {identifier:'wave-intimacy-conquest',enabled:custom},{identifier:'wave-timebar',enabled:custom},
        {identifier:'wave-extra-weather',enabled:custom},{identifier:'wave-restate-on',enabled:custom},
        {identifier:'wave-restate-off',enabled:false},{identifier:'wave-restate-expand',enabled:!custom},
      ] },
  })
  const defaults = migrate1214(false)
  check(!enabled(defaults,'wave-style-adaptive') && enabled(defaults,'wave-style-light-novel') &&
    enabled(defaults,'wave-intimacy-gentle'), '1214 default groups adopt new defaults')
  const custom = migrate1214(true)
  check(enabled(custom,'wave-style-xianxia') && !enabled(custom,'wave-style-light-novel') &&
    enabled(custom,'wave-intimacy-conquest') && !enabled(custom,'wave-intimacy-gentle'), 'preserve custom groups without overlapping defaults')
  check(enabled(custom,'wave-timebar') && enabled(custom,'wave-extra-weather') && enabled(custom,'wave-restate-on')
    && !enabled(custom,'wave-restate-expand') && custom.settings.web_context_engine === false, '1214 switches retained')
  check(custom.updatedAt && custom.settings.prompts !== preset.settings.prompts && enabled(preset,'wave-style-light-novel'), 'migration leaves built-in preset unchanged')
  check(!before.matchedEntries.some(m => m.entry.comment === '美食家系统'), 'keyword absent')
  check(after.matchedEntries.some(m => m.entry.comment === '美食家系统'), 'keyword present')
  const action = after.messages.findLast(m => m.role === 'user')?.content
  check(after.roll?.receipt && action === '打开美食家系统，听雪客、诸天_重置_3.8、5\n\n' + after.roll.receipt, 'card macros and current roll')
  check(after.messages.every(m => m.content.trim() && !/\{\{(?:random|setvar|getvar|\/\/)/i.test(m.content)), 'preset macros')
  check(after.systemPrompt.includes('当前推进速度：随步而行'), 'preset variables resolved')
  check(after.systemPrompt.includes('<main_clock>') === false && !after.systemPrompt.includes('<weather_continuity>'), 'optional time and weather start off')
  check(after.sampling.temperature === .98 && after.sampling.max_tokens === 65535, 'preset params')
  const render = (value: string) => assemblePrompt({
    preset: { settings: { main_prompt: value } }, history: [], lorebooks: [],
    userName: '', characterName: '', userInput: '', random: () => .9,
  }).messages[0].content
  check(render('{{setvar::test::值::1}}{{// 注释}}{{getvar::test}}{{random::甲::乙}}') === '值::1乙', 'ordered macros')
  check(render('空{{getvar::test}}') === '空', 'per-turn scope')
  return { checks }
}
