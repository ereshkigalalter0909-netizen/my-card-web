import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

test('matched legacy rules survive missing preset slots and tiny budgets without execution', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const load = name => server.ssrLoadModule('/src/' + name + '.ts')
  const { cardBookId } = await load('card/state')
  const { assembleChatPrompt } = await load('sillytavern/library')
  const { createCardChat } = await load('sillytavern/chat')
  const entries = [
    { comment: '变量列表', content: '<% throw Error("not executable") %> {{user}}', constant: true },
    { comment: '[mvu_update]变量更新规则', content: '<UpdateVariable>规则</UpdateVariable>', position: 4, constant: true },
    { comment: 'stat_data.当前环境', content: '// ==UserScript==\n<script>环境</script>', key: ['山门'] },
    { comment: '手动禁用', content: '禁用条目', constant: true, disable: true },
    { comment: '未触发', content: '未触发条目', key: ['独有触发词'] },
  ]
  const settings = { openai_max_context: 128, prompt_order: [{ identifier: 'main', enabled: true }] }
  const book = { id: cardBookId, entries }
  const library = { books: [book], activeLorebookIds: [cardBookId], worldBook: true,
    presets: [{ id: 'test', settings }], activePresetId: 'test' }
  const chat = createCardChat(0, '简单', '测试')
  const result = assembleChatPrompt(chat, '去山门', library)
  assert.ok(result.contextWarning)
  assert.equal(result.matchedEntries.length, 3)
  const sent = result.messages.map(m => m.content)
  for (const entry of entries.slice(0, 3)) {
    assert.equal(sent.filter(s => s === entry.content.replace('{{user}}', '测试')).length, 1)
  }
  for (const entry of entries.slice(3)) assert.ok(!sent.includes(entry.content))
  assert.equal(assembleChatPrompt(chat, '去山门', library, false).matchedEntries.length, 0)
})
