import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encounters, chapters, mortalRoster } from '../src/codex.ts'

function scene(score, present=true, bond='无', name='月姬') {
  return {state:{
    世界定位:{当前场景:'山村',区域人物:['古月阴荒']},
    在场人物:present ? [{姓名:name}] : [],
    角色面板:[{姓名:name,好感度:score,关系阶段:bond}],
  }}
}
function seen(...snapshots) {
  return encounters({messages:snapshots.map(variablesAfter=>({variablesAfter})),variables:snapshots.at(-1)})
}
const find = name => mortalRoster.find(p=>p.name===name)
const woman = find('月姬')

test('codex has unique biographies and never unlocks from a regional listing or hidden observer',()=>{
  assert.equal(new Set(mortalRoster.map(p=>p.name)).size,mortalRoster.length)
  assert.ok(mortalRoster.every(p=>p.name && p.bio && p.place && p.region))
  for(const bond of ['无','未相识','暗中注视/利益寄托','宗祖(幕后破例者)','陌生人','沉睡的太古剑灵']) {
    assert.equal(seen(scene(100,false,bond)).size,0)
  }
  assert.equal(seen(scene(60,false,'旧识')).get('月姬').first,'旧识')
  assert.equal(seen(scene(0,true,'陌生人')).get('月姬').first,'山村')
  assert.equal(seen(scene(10,true,'无','诺敏')).get('诺敏·阿勒坦').peak,10)
})

test('female story thresholds are inclusive and met-only',()=>{
  assert.deepEqual(chapters(woman),[])
  assert.deepEqual(chapters(find('张夜麟'),{peak:100}),[])
  for (const [peak,count] of [[59,0],[60,1],[79,1],[80,2],[99,2],[100,3]]) {
    assert.equal(chapters(woman,{peak}).filter(ch=>ch.unlocked).length,count)
  }
})

test('only reached floors in the active save count, even after the character leaves or affinity falls',()=>{
  const start=scene(32), high=scene(100,false), low=scene(5,false)
  const after=seen(start,high,low).get('月姬')
  assert.equal(after.peak,100)
  assert.equal(after.record.好感度,5)
  assert.equal(seen(start,low).get('月姬').peak,32)
  assert.equal(seen(low).size,0)
  assert.equal(seen(scene(100,false,'暗中注视'),start).get('月姬').peak,32)
})
