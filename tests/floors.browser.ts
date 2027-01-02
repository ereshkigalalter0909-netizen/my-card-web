// On the local Vite site run: await (await import('/tests/floors.browser.ts')).testFloors()
import { appendAssistantReply, branchChat, createChat, migrateSlot, truncateChatAt, updateLive } from '../src/sillytavern/chat'
import { listChats, listSlots, slotIds, writeSlot, exportBackupJSON, importAllData, SillyTavernWebDB, presetRow } from '../src/sillytavern/database'
import { defaultPresets } from '../src/session'

function check(condition: boolean, name: string) {
  if (!condition) throw new Error(name)
}

export async function testFloors() {
  const original = createChat(0, '困难')
  const before = original.variables.stats
  const after = { ...before, affinity: 22, spirit: 56 }
  const third = appendAssistantReply(original, 1,
    '<maintext>雨停了。</maintext><option>问询\n回山</option><sum>雨停</sum>',
    { title: '问询', before, action: 1, dice: 18 }, after)
  const floor = third.messages[2]
  after.spirit = 0
  check(floor.parsed.options.length === 2 && floor.parsed.maintext === '雨停了。' && floor.parsed.sum === '雨停', 'parsed')
  check(floor.variablesAfter.stats.spirit === 56 && floor.variablesAfter.state.角色面板[0].好感度 === 22, 'post-update')
  const fourth = appendAssistantReply(third, 2, '归山', { title: '回山', before: third.variables.stats, action: 0, dice: 9 }, { ...third.variables.stats, points: 90 })
  const live = updateLive(fourth, { ...fourth.variables.stats, points: 15 })
  const copy = branchChat(live, 2)
  copy.variables.state.角色面板[0].羁绊记忆.push('分支')
  check(!copy.messages[2].variablesAfter.state.角色面板[0].羁绊记忆.includes('分支'), 'live snapshot isolation')
  copy.messages[2].variablesAfter.state.角色面板[0].羁绊记忆.push('分支')
  copy.messages[2].parsed.options.pop()
  check(floor.parsed.options.length === 2 && !floor.variablesAfter.state.角色面板[0].羁绊记忆.includes('分支'), 'history isolation')
  const cut = truncateChatAt(live, 2)
  check(copy.id !== live.id && cut.id === live.id && cut.messages.length === 3 && live.messages.length === 4, 'inclusive cutoff')
  check(cut.variables.stats.points === 80 && truncateChatAt(live, 3).variables.stats.points === 90, 'restore snapshot instead of live state')
  check(truncateChatAt(live, 0).messages.length === 1, 'first floor')
  for (const index of [-1, 0.5, 4]) {
    let rejected = false
    try { truncateChatAt(live, index) } catch { rejected = true }
    check(rejected, 'invalid index')
  }
  const turn = { title: '回山', text: '归山', before, after: before, action: 0, dice: 9, parent: null }
  const slots = migrateSlot({ opening: 0, difficulty: '困难', head: 1, stats: before,
    history: [{ ...turn, id: 1 }, { ...turn, id: 2 }] }, 'slot-1')
  check(slots.length === 2 && slots[1].messages[2].id === 2, 'legacy paths')

  const db = new SillyTavernWebDB('FloorTest-' + crypto.randomUUID())
  try {
    await db.open()
    await importAllData({ version: 1, exportedAt: Date.now(), lorebooks: [{ id: 'l', name: '世界书', entries: [{ key: '山' }], updatedAt: 1 }],
      presets: [presetRow(defaultPresets)], settings: [{ key: 'activeChatId', value: live.id }], chats: [live, copy] }, db)
    const json = await exportBackupJSON(db)
    const { exportedAt, ...expected } = JSON.parse(json)
    await db.chats.clear()
    await db.lorebooks.clear()
    await db.settings.add({ key: 'extra', value: 123 })
    await db.presets.clear()
    await importAllData(json, db)
    db.close()
    await db.open()
    async function compare() {
      const saved = JSON.parse(await exportBackupJSON(db))
      saved.exportedAt = exportedAt
      check(JSON.stringify(saved) === json, 'four-table round trip / atomic restore')
    }
    await compare()
    const damaged = JSON.parse(json)
    delete damaged.chats[0].messages[0].variablesAfter
    for (const bad of ['{', damaged, { ...expected, exportedAt, version: 2 }, { ...expected, exportedAt, chats: [live, live] }]) {
      let rejected = false
      try { await importAllData(bad, db) } catch { rejected = true }
      check(rejected, 'invalid backup should fail')
      await compare()
    }
    const snapshot = JSON.parse(await exportBackupJSON(db, cut))
    check(snapshot.chats.find((row: typeof live) => row.id === live.id).messages.length === 3, 'export includes current floor')
    await compare()
    const id = slotIds[0]
    await writeSlot(live, id, undefined, db)
    const pending = await writeSlot(copy, id, undefined, db)
    check(pending?.floors === live.messages.length, 'unseen slot requires confirmation')
    await writeSlot(copy, id, pending, db)
    const changed = await writeSlot(live, id, pending, db)
    check(changed?.floors === copy.messages.length, 'stale confirmation cannot overwrite another tab')
    const preserved = (await listChats(db)).find(row => row.name.includes('覆盖前'))
    check(preserved?.floors === live.messages.length, 'previous checkpoint retained')
    await db.chats.put({ ...live, name: '更新进度' })
    await importAllData(json, db)
    db.close()
    await db.open()
    const restored = await listChats(db)
    check(restored.some(row => row.name === '恢复前 · 更新进度'), 'restore protects conflicting progress')
    check(restored.some(row => row.id === preserved?.id), 'restore keeps unrelated saves')
    check((await listSlots(db))[0]?.floors === copy.messages.length, 'slot survives restore and reopen')
    await db.chats.put({ id: 'old', name: '旧档', messages: [] } as typeof live)
    check((await listChats(db)).length === restored.length + 1, 'legacy entry does not hide valid sessions')
    return 'passed'
  } finally {
    await db.delete()
  }
}
