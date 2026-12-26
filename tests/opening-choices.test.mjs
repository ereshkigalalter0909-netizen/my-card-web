import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import preset from '../src/card/preset.json' with { type: 'json' }

test('only the initial 真武秘境 floor offers the two authored actions', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const load = file => server.ssrLoadModule('/src/' + file + '.ts')
  const { card, wavePresetId } = await load('card/state')
  const { createCardChat, openingScene, appendAssistantReply, truncateChatAt } = await load('sillytavern/chat')
  const { assembleChatPrompt } = await load('sillytavern/library')
  const choices = ['恭敬地上香行礼之后进入大殿', '感受到身后迫近的杀气，来不及多想急忙进入大殿躲避']
  let temple
  for (const [i, story] of card.stories.entries()) {
    const chat = createCardChat(i, '简单', '听雪')
    if (story.title === '真武秘境') {
      temple = chat
      assert.deepEqual(openingScene(chat).options, choices)
      assert.doesNotMatch(chat.messages[0].parsed.maintext, /请二选一|上香行礼/)
    } else {
      chat.messages[0].parsed.options = ['旧选项']
      assert.deepEqual(openingScene(chat).options, [])
    }
  }
  assert.ok(temple)
  // Legacy saves embedded the choices in the text as well as in the options array.
  const first = temple.messages[0]
  first.parsed.maintext = first.content
  first.parsed.options.push('额外选项')
  assert.deepEqual(openingScene(temple).options, choices)
  const stats = temple.variables.stats
  const next = appendAssistantReply(temple, 1, '<maintext>雨停了。</maintext><option>进殿\n回山</option>',
    { title: choices[0], action: 3, before: stats, dice: 0 }, stats)
  assert.deepEqual(openingScene(next).options, [])
  assert.deepEqual(openingScene(truncateChatAt(next, 0)).options, choices)

  const wave = structuredClone(preset)
  const rows = wave.prompt_order.flatMap(group => group.order ?? group)
  rows.find(row => row.identifier === 'wave-extra-options').enabled = true
  for (const settings of [wave, {}]) {
    const library = { books: [], activeLorebookIds: [], worldBook: false,
      presets: [{ id: wavePresetId, settings }], activePresetId: wavePresetId }
    for (const split of [false, true]) {
      const { messages } = assembleChatPrompt(temple, choices[0], library, false, split)
      const sent = messages.map(message => message.content).join('\n')
      assert.doesNotMatch(sent, /<option>|<action_options>|行动选项每个编号|请二选一|入大殿躲避/)
      assert.ok(sent.includes(choices[0]))
      const format = messages.at(-1).content
      assert.match(format, /不要列出行动选项/)
      assert.equal(format.includes('<vars>'), !split)
    }
  }
})
