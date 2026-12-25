import { dateOf } from '../src/calendar'
import { stones } from '../src/chronicle'
import { card, cardCatalog, cardBookId } from '../src/card/state'
import { createCardChat, appendAssistantReply, previewVariables, truncateChatAt, branchChat, updateLive } from '../src/sillytavern/chat'
import { parseBackup } from '../src/sillytavern/database'
import { assembleChatPrompt, type PromptLibrary } from '../src/sillytavern/library'
import { StreamTagParser } from '../src/sillytavern/stream-parser'
import book from '../src/card/world.json?raw'

export function testCard() {
  let checks = 0
  function check(value: unknown, label: string) {
    checks++
    if (!value) throw new Error(label)
  }
  const library: PromptLibrary = {
    activePresetId: 'test', activeLorebookIds: [cardBookId], worldBook: true,
    books: [{ id: cardBookId, name: card.name, updatedAt: 0, entries: JSON.parse(book) }],
    presets: [{ id: 'test', name: 'test', updatedAt: 0, settings: { openai_max_context: 65536, openai_max_tokens: 4096 } }],
  }
  const chats = card.stories.map((_, i) => createCardChat(i, '困难', '听雪客'))
  check(chats.length === 19, 'opening count')
  check(!JSON.stringify(card.initial).includes('勿忘剑'), '默认开局不预置勿忘剑')
  for (const chat of chats) {
    const opening = chat.messages[0]
    check(dateOf(chat.variables.chronicle!.day).year === 4500 && chat.variables.state.世界定位.时间.includes('4500年'), '全开局统一苍玄历4500年')
    check(!JSON.stringify(opening.variablesAfter).includes('勿忘剑'), chat.name + '初始变量不含勿忘剑')
    check(!chat.discoveries?.some(item => item.name === '勿忘剑'), chat.name + '不提前解锁勿忘剑')
    check(chat.variables.state.用户面板.姓名 === '听雪客' && chat.messages.length === 1, 'player')
    check(opening.parsed.maintext && !/<initvar>|<UpdateVariable>|\{\{user\}\}/i.test(opening.parsed.maintext), 'opening text')
    const prompt = assembleChatPrompt(chat, '四处看看', library)
    check(prompt.messages.some(m=>m.content.includes('【天道年表】苍玄历4500年')), '天道年表随当前变量发出')
    check(prompt.historyTokens <= prompt.historyBudget, 'history budget')
    check(prompt.matchedEntries.some(m => m.entry.comment === '困难难度'), 'difficulty')
    check(prompt.messages.some(m => m.content.includes('<%')), 'template text retained')
    check(prompt.messages.some(m => m.content.includes('<UpdateVariable>')), 'legacy variable rules retained')
  }
  const evil = assembleChatPrompt(createCardChat(0, '全员恶仙', '听雪客'), '出发', library)
  check(evil.matchedEntries.some(m => m.entry.comment === '恶仙难度'), 'hardest difficulty')
  check(evil.messages.some(m => /==UserScript==/.test(m.content)), 'script retained as text')
  const first = chats[0]
  check(cardCatalog(first.variables.cardData!).arts[0][3] === '天阶', 'real item grade')
  const temple = chats.find(chat => chat.name === '真武秘境')!
  check(temple.variables.state.世界定位.区域人物.filter(p => p.姓名 === '杨婵').length === 1, '玄天观附近有一位杨婵')
  check(temple.variables.state.用户面板.本命法宝 === '北方黑驰衮角断魔雄剑', '玄天观本命法宝')
  check(!!temple.discoveries?.some(item => item.name === '北方黑驰衮角断魔雄剑' &&
    item.grade === '玄天之宝' && item.detail.includes('杨婵')), '玄天观雄剑收录到已有图鉴条目')
  check(chats[18].variables.state.灵兽面板[0].名称 === '幽蘅', 'per-opening variables')
  check(chats[18].variables.state.用户面板.本命法宝 === '魂幡', '古墓苏醒保留魂幡')
  const parser = new StreamTagParser()
  const raw = '<think>内部<maintext>隐藏</maintext></think><maintext>雨落。</maintext><option>回山\n开门</option><sum>下雨</sum><vars>{"用户面板":{"灵力":42,"持有物品":{"回灵丹":{"数量":3,"类型":"丹药"}}}}</vars>'
  const preview = previewVariables(first, parser.feed(raw).patch)
  check(preview.stats.spirit === 42 && first.variables.stats.spirit === 5, 'isolated live preview')
  const stats = first.variables.stats
  const next = appendAssistantReply(first, 1, raw, { title: '听雨', action: 3, dice: 0, before: stats }, stats, parser.finish())
  const deal = '<maintext>次日收到三十灵石，花去十枚灵石购得回灵丹。</maintext><vars>{"天道结算":{"经过天数":1,"灵石收入":30,"交易":[{"物品":"回灵丹","数量":1,"总价":10}]}}</vars>'
  const paid = appendAssistantReply(first, 1, deal, { title: '交易', action: null, dice: 0, before: stats }, stats)
  check(paid.variables.chronicle!.day === first.variables.chronicle!.day+1 && stones(paid.variables.cardData!)===20, '日期与交易落盘')
  check(paid.variables.stats.pills === stats.pills+1 && !('天道结算' in paid.variables.cardData!), '持有物品与快捷栏同步，结算指令不留存')
  check(stones(truncateChatAt(paid,0).variables.cardData!)===0 && stones(branchChat(paid,1).variables.cardData!)===20,'分支与回退独立记账')
  const after = updateLive(next, { ...next.variables.stats, pills: 2 })
  check(after.variables.state.用户面板.背包.丹药[0].数量 === 2 && next.messages[1].variablesAfter.stats.pills === 3, 'inventory snapshot')
  check(after.variables.state.剧情标记.当前剧情总结 === '下雨', 'summary projection')
  check(truncateChatAt(after, 0).variables.stats.spirit === 5 && branchChat(after, 1).variables.stats.spirit === 42, 'floor recovery')
  check(parseBackup(JSON.stringify({ version: 1, exportedAt: 1, lorebooks: [], presets: [], settings: [], chats: [...chats, branchChat(after, 1)] })).chats.length === 20, 'backup')
  return { checks }
}
