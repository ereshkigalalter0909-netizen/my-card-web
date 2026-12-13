// Convert a V3 card to data only. No helper scripts, HTML execution or template engine.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { parse } from 'yaml'

const { data } = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))
const dir = new URL('../src/card/', import.meta.url)
mkdirSync(dir, { recursive: true })
const save = (name, value) => writeFileSync(new URL(name + '.json', dir), JSON.stringify(value, null, 2) + '\n')
const titles = ['断尘古径', '青阳退婚', '飞絮同行', '万蛊噬龙窟', '魔窟血拍', '北原矿奴', '东瀛常夜', '百毒城破庙', '黑风瘴林', '北海绝渊', '葬剑秘境', '断缘谷口', '荒星古坛', '真武秘境', '界外行者', '南疆商队', '失忆村医', '破冰之契', '古墓苏醒']
function variables(text) {
  const value = parse(text.replace(/\{\{user\}\}/gi, '__CARD_USER__'), { maxAliasCount: 0 })
  return JSON.parse(JSON.stringify(value).replaceAll('__CARD_USER__', '{{user}}'))
}
const entries = data.character_book.entries
const initial = variables(entries.find(row => row.comment === '[InitVar]').content)
const stories = data.alternate_greetings.map((message, index) => {
  const match = message.match(/<initvar>([\s\S]*?)<\/initvar>/i)
  const raw = match ? variables(match[1]) : initial
  const text = message.split(/<UpdateVariable>/i)[0].trim().replaceAll('\r\n', '\n')
  return { title: titles[index], text, raw }
})
save('openings', { name: data.name, bookName: data.character_book.name, introduction: data.first_mes, initial, stories })
save('world', entries.map(({id, keys, secondary_keys, comment, content, enabled, constant, selective, insertion_order, extensions: e}) => ({
  uid: id, comment, key: keys, keysecondary: secondary_keys, content, disable: !enabled, constant, selective,
  order: insertion_order, position: e.position, depth: e.depth, role: e.role, probability: e.probability,
  useProbability: e.useProbability, excludeRecursion: e.exclude_recursion, preventRecursion: e.prevent_recursion,
  delayUntilRecursion: e.delay_until_recursion, outletName: e.outlet_name,
  selectiveLogic: e.selectiveLogic, scanDepth: e.scan_depth, matchWholeWords: e.match_whole_words, caseSensitive: e.case_sensitive,
})))

if (process.argv[3]) {
  const preset = JSON.parse(readFileSync(process.argv[3], 'utf8').replace(/^\uFEFF/, ''))
  if (!Array.isArray(preset.prompts) || !Array.isArray(preset.prompt_order)) throw Error('无效的聊天预设')
  // The web client uses only the JSON preset, never injected Tavern extension code.
  delete preset.extensions
  save('preset', preset)
}
