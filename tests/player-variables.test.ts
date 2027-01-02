import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { normalizePlayerPatch, playerUpdateRules } from '../src/playerVariables.ts'

test('面板别名写回角色卡，明确的零值优先，伤势可清除', () => {
  assert.deepEqual(normalizePlayerPatch({ 当前生命值: 25, 法力: 156, 伤势状态: '轻伤' }),
    { 生命: 25, 灵力: 156, 当前状态: ['轻伤'] })
  assert.deepEqual(normalizePlayerPatch({ 生命值: 90, 生命: 0, 灵力: 0, 法力: 60, 当前状态: '无' }),
    { 生命: 0, 灵力: 0, 当前状态: [] })
})

test('变量更新不能覆盖创建选择和计算上限，保留后天神通及原补丁', () => {
  const patch = Object.freeze({ 先天属性: { 魅力: 4 }, 修炼天资: '甲', 天赋神通: [], 生命上限: 100,
    法力上限: 100, 灵力上限: 100, 神通: { 水遁: {} } })
  assert.deepEqual(normalizePlayerPatch(patch), { 神通: patch.神通 })
})

test('内置更新规则只替换生命与法力的固定上限', () => {
  const entries = JSON.parse(readFileSync(new URL('../src/card/world.json', import.meta.url), 'utf8'))
  const rules = entries.find((entry: { uid: number }) => Number(entry.uid) === 130).content
  const updated = playerUpdateRules(rules)
  assert.match(updated, /0~生命上限/)
  assert.match(updated, /0~灵力上限/)
  assert.equal(updated.replace(/(生命|灵力)上限（未设时为100）/g, '100'), rules)
})
