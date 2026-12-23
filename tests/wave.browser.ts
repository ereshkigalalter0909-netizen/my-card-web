import { card, cardBookId, wavePresetId } from '../src/card/state'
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
  const preset = { ...importPreset(wave, '我即浪潮-1214-Clarté'), id: wavePresetId }
  const book = { id: cardBookId, name: card.bookName, updatedAt: 0, entries: JSON.parse(world) }
  const library: PromptLibrary = {
    activePresetId: preset.id, activeLorebookIds: [book.id], worldBook: true,
    books: [book], presets: [preset],
  }
  const chat = createCardChat(0, '困难', '听雪客')
  const before = assembleChatPrompt(chat, '听雨', library)
  const after = assembleChatPrompt(chat, '打开美食家系统，{{user}}、{{char}}、{{用户面板.灵力}}', library)
  check(book.name === '诸天_重置世界书_3.8' && book.entries.length === 320, '3.8 card')
  check(resolveOrder(preset.settings).filter(r => r.enabled).length === 86, 'wave order')
  check(after.systemPrompt.includes('<character_motivation>'), '1214 motivation rule')
  const old = {...preset,settings:{...preset.settings,temperature:.65,function_calling:false,wave_output:true,
    prompt_order:[{identifier:'wave-restate-on',enabled:false},{identifier:'wave-restate-off',enabled:true},
      {identifier:'wave-restate-expand',enabled:false},{identifier:'wave-timebar',enabled:true}]}}
  const upgraded = upgradeWave(preset,old)
  const enabled = (p: typeof preset,id:string)=>resolveOrder(p.settings).find(row=>row.identifier===id)?.enabled
  check(upgraded.settings.temperature===.65 && !upgraded.settings.function_calling && upgraded.settings.wave_output===true,'wave settings retained')
  check(enabled(upgraded,'wave-restate-off')===true && !enabled(upgraded,'wave-restate-expand'),'custom restatement retained')
  check(enabled(preset,'wave-restate-expand')===true && !enabled(upgraded,'wave-timebar'),'new defaults independent')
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
