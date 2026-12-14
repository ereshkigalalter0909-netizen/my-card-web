import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import world from '../src/card/world.json' with { type: 'json' }
import preset from '../src/card/preset.json' with { type: 'json' }

test('difficulty selects one built-in CoT and the matching dice engine per save', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const load = file => server.ssrLoadModule('/src/' + file + '.ts')
  const { assembleChatPrompt, storyBook } = await load('sillytavern/library')
  const { createCardChat } = await load('sillytavern/chat')
  const { cardBookId, wavePresetId } = await load('card/state')
  const { forDifficulty } = await load('dice/index')
  const titles = ['宝宝难度cot', '困难难度cot', 'cot 2 真实难度专属', 'cot 2 全员恶仙']
  const entries = [...world, ...titles.slice(0, 2).map((comment, i) => ({
    comment, uid: 9000+i, content: '规则' + i + '【<%- curRoll %>】', disable: true, probability: 0,
  }))]
  const book = { id: cardBookId, entries }
  const library = { books: [book], presets: [{ id: wavePresetId, settings: preset }],
    activePresetId: wavePresetId, activeLorebookIds: [cardBookId], worldBook: true }
  for (const [i, difficulty] of ['简单', '困难', '真实修仙', '全员恶仙', '简单'].entries()) {
    const chat = createCardChat(0, difficulty, '测试')
    const active = forDifficulty(entries, difficulty).filter(e => e.difficultyCot && !e.disable)
    assert.equal(active.length, 1)
    assert.ok(active[0].comment.startsWith(titles[i%4]))
    const result = assembleChatPrompt(chat, '迎战', library)
    const hits = result.matchedEntries.filter(m => m.entry.difficultyCot)
    assert.equal(hits.length, 1)
    assert.equal(hits[0].entry.comment, active[0].comment)
    const { value, fields, prompt } = result.roll
    assert.ok(value >= 1 && value <= 100)
    assert.equal(fields.curDiff, ['easy','hard','realistic','evil'][i%4])
    if (difficulty === '简单') {
      assert.equal(value, 100)
      assert.match(prompt, /自动掷骰上下文锁定/)
    } else {
      assert.ok(Number(fields.curNpcRoll) > 0)
      assert.match(prompt, /v7.7/)
    }
    assert.equal(result.messages.filter(m => m.content === prompt).length, 1)
    const content = hits[0].entry.content
    assert.ok(content.includes(String(value)))
    assert.ok(!content.includes('<%'))
    assert.equal(result.messages.filter(m => m.content === content.replaceAll('{{user}}', '测试')).length, 1)
    assert.equal(assembleChatPrompt(chat, '领取奖励', library).roll.value, 0)
    assert.equal(assembleChatPrompt(chat, '迎战', library, false).roll, undefined)
    const imported = { ...book, id: 'custom' }
    assert.equal(storyBook(imported, difficulty), imported)
  }
  assert.ok(entries.slice(-2).every(e => e.disable))
})
