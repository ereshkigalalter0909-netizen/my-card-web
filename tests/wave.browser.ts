import { card, cardBookId, wavePresetId } from '../src/card/state'
import { createCardChat } from '../src/sillytavern/chat'
import { assembleChatPrompt, type PromptLibrary } from '../src/sillytavern/library'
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
  const preset = { ...importPreset(wave, '我即浪潮-1209-Résurrection'), id: wavePresetId }
  const book = { id: cardBookId, name: card.bookName, updatedAt: 0, entries: JSON.parse(world) }
  const library: PromptLibrary = {
    activePresetId: preset.id, activeLorebookIds: [book.id], worldBook: true,
    books: [book], presets: [preset],
  }
  const chat = createCardChat(0, '困难', '听雪客')
  const before = assembleChatPrompt(chat, '听雨', library)
  const after = assembleChatPrompt(chat, '打开美食家系统，{{user}}、{{char}}、{{用户面板.灵力}}', library)
  check(book.name === '诸天_重置世界书_3.8' && book.entries.length === 320, '3.8 card')
  check(resolveOrder(preset.settings).filter(r => r.enabled).length === 88, 'wave order')
  check(!before.matchedEntries.some(m => m.entry.comment === '美食家系统'), 'keyword absent')
  check(after.matchedEntries.some(m => m.entry.comment === '美食家系统'), 'keyword present')
  check(after.messages.some(m => m.role === 'user' && m.content === '打开美食家系统，听雪客、诸天_重置_3.8、5'), 'card macros')
  check(after.messages.every(m => m.content.trim() && !/\{\{(?:random|setvar|getvar|\/\/)/i.test(m.content)), 'preset macros')
  check(after.systemPrompt.includes('当前推进速度：随步而行'), 'preset variables resolved')
  check(after.systemPrompt.includes('{起点}') && after.systemPrompt.includes('{标准气象术语}'), 'clock and weather templates')
  check(after.sampling.temperature === .98 && after.sampling.max_tokens === 65535, 'preset params')
  const render = (value: string) => assemblePrompt({
    preset: { settings: { main_prompt: value } }, history: [], lorebooks: [],
    userName: '', characterName: '', userInput: '', random: () => .9,
  }).messages[0].content
  check(render('{{setvar::test::值::1}}{{// 注释}}{{getvar::test}}{{random::甲::乙}}') === '值::1乙', 'ordered macros')
  check(render('空{{getvar::test}}') === '空', 'per-turn scope')
  return { checks }
}
