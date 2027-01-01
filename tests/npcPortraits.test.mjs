import assert from 'node:assert/strict'
import { test } from 'node:test'
import { profiles } from '../src/codex.ts'
import { linkedPortraits, isLinkedPortrait, npcArtUrl, portraitOrigin } from '../src/linkedPortraits.ts'
import { npcPortrait } from '../src/npcPortraits.ts'
import art from '../src/card/npc-art.json' with { type: 'json' }

const pick = (姓名, 性别, 身份) => npcPortrait({ 姓名, 性别, 身份 }, 2)

test('all supplied files belong to exactly one NPC pool and support the portrait cache', () => {
  const files = Object.values(art).flatMap(group => Object.values(group).flat())
  assert.equal(files.length, 436)
  assert.equal(new Set(files).size, files.length)
  for (const file of files) {
    assert.equal(file, file.trim())
    assert.ok(isLinkedPortrait(npcArtUrl(file)))
    assert.equal(portraitOrigin(npcArtUrl(file)), 'https://raw.githubusercontent.com/weiwei2222661/-1/main/npc/' + file + '.png')
  }
  assert.equal(portraitOrigin(npcArtUrl('知客僧1 ')), undefined)
  assert.equal(portraitOrigin(npcArtUrl('../other')), undefined)
})

test('all roles resolve by gender and never borrow from the opposite pool', () => {
  for (const [role, group] of Object.entries(art)) {
    for (const sex of ['男', '女']) {
      const url = pick('路人甲', sex, role)
      const allowed = group[sex] ?? group.通用
      if (allowed) assert.ok(allowed.map(npcArtUrl).includes(url), role + sex + ' ' + url)
      else assert.equal(url, undefined, role + sex)
    }
    if (group.男 && group.女) assert.equal(pick(role), undefined, role)
  }
})

test('old saves, explicit gender, specific jobs and consistent selection across views', () => {
  assert.match(pick('客栈老板娘'), /客栈老板娘/)
  assert.match(pick('王掌柜', '女性'), /商铺女掌柜/)
  assert.match(pick('王掌柜', '男性'), /商铺掌柜/)
  assert.match(pick('成衣铺女掌柜'), /成衣铺女掌柜/)
  assert.match(pick('张三', '男', '酒楼掌柜'), /酒楼掌柜/)
  assert.match(pick('跑堂小二'), /店小二/)
  assert.match(pick('同门师姐'), /同[名门]女修/)
  assert.match(pick('无面影魔'), /无面影魔/)
  assert.equal(pick('药童', '女'), undefined)
  assert.equal(pick('女掌柜', '男'), undefined)
  assert.equal(pick('路人', '未知', '商铺伙计'), undefined)
  assert.equal(pick('路人甲', '女', '商铺伙计'), pick('路人甲', '女性', '商铺伙计'))
  assert.equal(npcPortrait({姓名:'路人', 当前状态:'正在拜访酒楼掌柜'}, 0), undefined)
})

test('all named characters, even without art, aliases and fixed forms stay out of NPC pools', () => {
  for (const name of [...linkedPortraits.keys(), ...profiles.map(p => p.name), '巴尔', '阴罗宗主', '杨婵（掌柜）', '赵琰【麻木村魂】']) {
    assert.equal(pick(name, '女', '商铺掌柜'), undefined, name)
    assert.equal(pick(name, '男', '商铺掌柜'), undefined, name)
  }
})
