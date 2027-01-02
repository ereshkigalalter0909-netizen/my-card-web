import { doses, herbsIn, matchRecipe, planBatch, recipes, validRecipe, type Recipe } from '../src/alchemy'
import { createCardChat, appendAssistantReply, branchChat, previewVariables, truncateChatAt } from '../src/sillytavern/chat'
import { parseBackup } from '../src/sillytavern/database'
import { assembleChatPrompt } from '../src/sillytavern/library'
import { parseReply } from '../src/sillytavern/stream-parser'

export function testAlchemy() {
  let checks = 0
  function check(value: unknown, label: string) {
    checks++
    if (!value) throw new Error(label)
  }
  const formula: Recipe = {
    药材: { 凝露草: 1, 青灵芝: 1 },
    丹药: { 名称: '回灵丹', 数量: 1, 品阶: '一品', 作用: '恢复灵力' },
  }
  for (const n of [0, 1, 2, 9, 10, 2.5]) {
    check(validRecipe({ ...formula, 药材: { 凝露草: n } }) === (n === 2 || n === 9), '剂量限制 ' + n)
  }
  for (const recipe of recipes) {
    check(matchRecipe(doses(recipe).reverse()) === recipe, '丹方唯一且药序无关')
    const bag=Object.fromEntries(doses(recipe).map(name=>[name,{类型:'药草',数量:1,年份:recipe.年份?.[name]}]))
    const planned=planBatch({用户面板:{持有物品:bag}},recipe)
    check(planned?.after[recipe.丹药.名称]?.数量===1 && doses(recipe).every(name=>planned.after[name]===null),'每味一份可炼'+recipe.丹药.名称)
  }
  const legacy=recipes.find(r=>r.丹药.名称==='小还元丹')!
  const stock={凝露草:{类型:'药草',数量:1},青灵芝:{类型:'材料',数量:1},赤血参:{类型:'药材',数量:1}}
  check(!!planBatch({用户面板:{持有物品:stock}},{...legacy,药材:{...legacy.药材,凝露草:2}}),'旧存档不再需要两份凝露草')
  const start = createCardChat(0, '简单', '听雪客')
  const stats = start.variables.stats
  const decision = { title: '寻药', action: 0, dice: 0, before: stats }
  const chat = appendAssistantReply(start, 1, '<maintext>得药。</maintext><vars>' + JSON.stringify({
    用户面板: { 持有物品: {
      凝露草: { 类型: '草药', 数量: 3, 产地: '幽谷' }, 青灵芝: { 类型: '灵药', 数量: 1 },
      回灵丹: { 类型: '丹药', 数量: 2 }, 令牌: { 类型: '杂物', 数量: 1 },
    } },
  }) + '</vars>', decision, stats)
  const raw = chat.variables.cardData
  check(herbsIn(raw).length === 2, '只筛选药材')
  check(!planBatch(raw, { ...formula, 药材: { 凝露草: 4 } }), '库存不足')
  check(!planBatch(raw, { ...formula, 药材: { 令牌: 1, 青灵芝: 1 } }), '不可投入杂物')
  const batch = planBatch(raw, formula)!
  const pending = { ...chat, pendingAlchemy: formula }
  const prompt = assembleChatPrompt(pending, '静候', {
    activePresetId: 'test', presets: [{ id: 'test', name: '测试', updatedAt: 0, settings: {} }],
    activeLorebookIds: [], books: [], worldBook: false,
  }, false, true, batch.message)
  check(prompt.messages.at(-3)?.content === '静候' && prompt.messages.at(-2)?.content === batch.message, '物品消息独立追加')
  const reply = parseReply('<maintext>丹成。</maintext><vars>{"pills":42,"用户面板":{"灵力":32,"持有物品":{"凝露草":{"数量":0},"青灵芝":{"数量":6},"回灵丹":{"数量":9},"石块":{"类型":"材料","数量":3}}}}</vars>')
  const stream = previewVariables(pending, reply.patch, batch.before)
  check(stream.stats.pills === 2 && stream.stats.spirit === 32 && herbsIn(stream.cardData).length === 2, '流式期间保留药材且其他数值正常刷新')
  const finish = (source: typeof chat) => appendAssistantReply(source, 2, reply.raw, decision, source.variables.stats, reply, batch)
  const next = finish(pending)
  check(!next.pendingAlchemy && next.messages[2].parsed.alchemy?.丹药.名称 === '回灵丹', '仅在新楼层结算一次')
  const bag = next.variables.state.用户面板.背包
  check(next.variables.stats.pills === 3 && bag.丹药.find(x => x.名称 === '回灵丹')?.数量 === 3, '丹药及镜像数值')
  check(bag.材料.some(x => x.名称 === '石块') && herbsIn(next.variables.cardData).length === 1, '其他物品正常更新')
  const items = (next.variables.cardData!.用户面板 as { 持有物品: Record<string, { 数量: number; 产地?: string }> }).持有物品
  check(!items.青灵芝 && items.凝露草.数量 === 2 && items.凝露草.产地 === '幽谷', '移除耗尽药材，部分消耗保留原属性')
  check(herbsIn(raw).length === 2 && truncateChatAt(next, 1).variables.stats.pills === 2, '回退原库存')
  check(finish(branchChat(next, 1)).variables.stats.pills === 3 && !branchChat(pending, 1).pendingAlchemy, '分支重掷')
  check(parseBackup(JSON.stringify({ version: 1, exportedAt: 1, lorebooks: [], presets: [], settings: [], chats: [next] })).chats.length === 1, '存档可恢复')
  return { checks }
}
