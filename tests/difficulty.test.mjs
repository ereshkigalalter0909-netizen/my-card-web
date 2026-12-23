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

test('the current action carries its actual roll even without tools or trailing system messages', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const load = file => server.ssrLoadModule('/src/' + file + '.ts')
  const { prepareChatPrompt } = await load('sillytavern/library')
  const { createCardChat, appendAssistantReply, missingRollNotice } = await load('sillytavern/chat')
  const { createApiRouter } = await load('sillytavern/api-router')
  const { cardBookId, wavePresetId } = await load('card/state')
  const library = { books: [{ id: cardBookId, entries: world }], activeLorebookIds: [cardBookId], worldBook: true,
    presets: [{ id: wavePresetId, settings: preset }], activePresetId: wavePresetId }
  const draw = '我抽取了天命主角系统后，默默的收拾着自身…'
  const social = '捂着受创发闷的胸口咳出淤血，不再靠近，只顺着她的话半真半假地拿云纤纤的暗手扯虎皮震慑她'
  const action = messages => messages.findLast(m => m.role === 'user').content
  for (const difficulty of ['简单', '困难', '真实修仙', '全员恶仙']) {
    const chat = createCardChat(0, difficulty, '测试')
    for (const input of [draw, social]) {
      const prompt = await prepareChatPrompt(chat, input, library)
      const { value, fields, dice, label } = prompt.roll
      assert.equal(fields.curMode, input === draw ? 'system_selection' : 'social_check')
      assert.equal(value, dice.rollResult)
      assert.ok(value > 0 && value <= 100)
      const sent = []
      const router = createApiRouter({ baseUrl: 'https://example.invalid/v1', apiKey: '', model: 'test' }, {
        wave: { reference: true, output: false },
        fetch: async (_, request) => {
          const body = JSON.parse(request.body)
          sent.push(action(body.messages))
          if (body.tools) return new Response('unsupported tools', { status: 400 })
          return Response.json({ choices: [{ message: { content: '<maintext>风停了。</maintext>' } }] })
        },
      })
      await router.generate(prompt.messages, new AbortController().signal)
      assert.equal(sent.length, 2)
      assert.equal(sent[0], sent[1])
      const note = sent[0].slice(input.length)
      assert.ok(sent[0].startsWith(input))
      assert.ok(note.includes(fields.curMode))
      assert.ok(note.includes((input === draw ? '抽取骰 = ' : '玩家原始骰：') + value + ' 点'))
      if (dice.npcRoll) assert.ok(note.includes('对手原始骰：' + dice.npcRoll + ' 点'))
      else assert.ok(!note.includes('对手原始骰'))
      if (difficulty !== '全员恶仙') continue
      const next = appendAssistantReply(chat, 2, '<maintext>风停了。</maintext>',
        { title: input, action: 1, dice: value, rollLabel: label, before: chat.variables.stats }, chat.variables.stats)
      const exempt = await prepareChatPrompt(next, '领取奖励', library)
      assert.equal(next.messages.at(-1).parsed.title, input)
      assert.equal(exempt.roll.value, 0)
      assert.doesNotMatch(action(exempt.messages), /玩家原始骰|抽取骰/)
      assert.ok(!exempt.messages.some(m => m.content.includes(note)))
      const disabled = await prepareChatPrompt(chat, input, library, false)
      assert.equal(action(disabled.messages), input)
      const parsed = next.messages.at(-1).parsed
      const thinking = input === draw ? '抽取骰 = 未投掷（默认绑定）' : '* 玩家原始骰：未投掷（顺延实时区间）'
      assert.ok(missingRollNotice({ ...parsed, thinking }).includes(label))
      assert.ok(!missingRollNotice({ ...parsed, thinking, dice: 0 }))
      assert.ok(!missingRollNotice({ ...parsed, thinking: '玩家原始骰：32 点，对手原始骰：未投掷' }))
    }
  }
})
