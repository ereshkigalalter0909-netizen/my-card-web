import test from 'node:test'
import assert from 'node:assert/strict'
import type { ChatSession } from '../src/sillytavern/chat.ts'
import { memories, memoryPrompt, reviseMemory, summaryForNext, validChanges } from '../src/sillytavern/memory.ts'

function save(rounds: number) {
  return { messages: Array.from({ length: rounds + 2 }, (_, i) => ({
    parsed: { action: i < 2 ? null : 0, maintext: '正文' + (i - 1), sum: '' },
    variablesAfter: { state: { 世界定位: { 当前场景: '山门' }, 在场人物: [{ 姓名: '青禾' }] } },
  })) } as unknown as ChatSession
}

test('two openings do not count, only completed five-round blocks are recorded', () => {
  for (let n = 0; n <= 11; n++) {
    assert.equal(Boolean(summaryForNext(save(n))), n === 4 || n === 9)
    assert.equal(memories(save(n)).length, Math.floor(n / 5))
  }
  assert.equal(memories(save(10))[0].text, '正文6\n正文7\n正文8\n正文9\n正文10')
})

test('model summary, edits and deletion follow the selected branch', () => {
  const chat = save(6)
  chat.messages[6].memorySummary = '五轮纪要'
  const [row] = memories(chat)
  assert.equal(row.text, '五轮纪要')
  const edited = reviseMemory(chat, { id: row.id, value: { ...row, text: '午时相见' } })
  assert.match(memoryPrompt(edited, '青禾', 2000), /午时相见/)
  assert.equal(memoryPrompt(edited, '青禾', 32), '')
  assert.equal(memoryPrompt({ ...edited, memoryEnabled: false }, '青禾', 2000), '')
  const deleted = reviseMemory(edited, { id: row.id, value: null })
  assert.deepEqual(memories(deleted), [])
  assert.deepEqual(memories({ ...deleted, messages: deleted.messages.slice(0, 7) }), [row])
  assert.equal(memories(chat)[0].text, '五轮纪要')
  assert.equal(validChanges([{ id: row.id, value: row }], 2), false)
})
