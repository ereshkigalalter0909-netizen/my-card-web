import assert from 'node:assert/strict'
import test from 'node:test'
import { createServer } from 'vite'

test('本命法宝在状态与储物栏共用当前楼层的资料', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const load = name => server.ssrLoadModule('/src/' + name + '.ts')
  const { createCardChat, appendAssistantReply, truncateChatAt } = await load('sillytavern/chat')
  const { bondedTreasureRow, introduction, realms, collectionList } = await load('catalog')
  const { panelRows } = await load('systemContent')
  const { detailRecord } = await load('itemDetails')
  const { projectCard, card } = await load('card/state')
  function inspect({ state, cardData }) {
    const row = bondedTreasureRow(state.用户面板.本命法宝, cardData)
    const bag = panelRows(state, undefined, row)[1]
    assert.deepEqual(bag.filter(r => r[0] === '本命法宝'), row ? [row] : [])
    return { row, bag, record: row && detailRecord(state, row, true) }
  }

  const sword = '北方黑驰衮角断魔雄剑'
  for (const realm of realms) {
    for (const { name } of collectionList([], realm, '法器鉴赏')) {
      assert.ok(introduction({ name, kind: '法器鉴赏', realm, detail: '' }).length >= 85, name)
    }
  }
  const starts = new Map([
    [13, [sword, '玄天之宝', '杨婵', /真武大帝.*伏魔真言/]],
    [18, ['魂幡', '古宝(可进化)', '万鬼魂源', /十万.*万魂幡.*荡魂殿/]],
  ])
  for (const i of card.stories.keys()) {
    const variables = JSON.parse(JSON.stringify(createCardChat(i, '简单', '听雪').variables))
    const before = JSON.stringify(variables)
    const { row, bag, record } = inspect(variables)
    if (starts.has(i)) {
      const [name, grade, spirit, story] = starts.get(i)
      assert.equal(row[1], name)
      assert.equal(row[3], grade)
      const facts = Object.fromEntries(record.facts)
      assert.equal(facts.品级, grade)
      assert.equal(facts.器灵, spirit)
      assert.equal(facts.认主, '已认主')
      assert.equal(facts.归档, undefined)
      assert.equal(facts.必杀技, i === 18 ? '百鬼夜行·拘魂噬魄' : undefined)
      assert.equal(record.sections[0].title, '法宝介绍')
      assert.ok(record.sections[0].text.length >= 150)
      assert.match(record.sections[0].text, story)
      assert.equal(introduction({ name, kind: '法器鉴赏', realm: '凡界', detail: '' }), record.sections[0].text)
    } else assert.equal(row, undefined)
    for (const item of bag) {
      const detail = detailRecord(variables.state, item, true)
      assert.ok(detail.sections[0].text.length >= 70, item[1])
    }
    assert.equal(JSON.stringify(variables), before)
  }

  const chat = createCardChat(13, '简单', '听雪')
  const { stats: before, cardData } = chat.variables
  const raw = structuredClone(cardData)
  raw.用户面板.持有物品['北方黑驰衮角荡魔雄剑（已认主）'] = { 数量: 1, 品级: '旧品级', 作用: '剑气尚未恢复' }
  raw.用户面板.法宝.未装备法宝 = [{ 名称: sword, 特效: '剑气尚未恢复' }]
  raw.用户面板.法宝.未装备法宝.push({ 名称: '秋江剑', 品级: '灵宝', 法宝介绍: '剑出秋江。', 作用: '分浪。', 特效: '分浪。' })
  const merged = inspect({ cardData: raw, state: projectCard(raw, before, 0) })
  assert.deepEqual(merged.bag.find(r => r[1] === '秋江剑'), ['未装备法宝', '秋江剑', '剑出秋江。\n分浪。', '灵宝'])
  assert.equal(merged.bag.filter(r => r[1].includes('魔雄剑')).length, 1)
  assert.equal(merged.row[3], '玄天之宝')
  assert.equal(merged.record.sections[1].text, '剑气尚未恢复')
  assert.equal(bondedTreasureRow('无字天书', { 用户面板: { 法宝: { 本命法宝: { 名称: '无字天书', 品级: '古宝' } } } })[3], '古宝')
  const patch = { 用户面板: { 法宝: { 本命法宝: { 名称: '无', 品阶: '无', 器灵: '无' } } } }
  const next = appendAssistantReply(chat, 1, '<maintext>断开认主。</maintext><vars>' + JSON.stringify(patch) + '</vars>',
    { title: '解除认主', action: 1, dice: 0, before }, before)
  assert.equal(inspect(next.variables).row, undefined)
  assert.equal(inspect(truncateChatAt(next, 0).variables).row[1], sword)
})
