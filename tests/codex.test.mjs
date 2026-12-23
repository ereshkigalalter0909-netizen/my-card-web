import { test } from 'node:test'
import assert from 'node:assert/strict'
import { encounters, chapters, mortalRoster, trackCodex, rewindCodex, validCodex } from '../src/codex.ts'

function scene(score, present=true, bond='无', name='月姬') {
  return {state:{
    世界定位:{当前场景:'山村',区域人物:['古月阴荒']},
    在场人物:present ? [{姓名:name}] : [],
    角色面板:[{姓名:name,好感度:score,关系阶段:bond}],
  }}
}
const chat = (...snapshots) => ({messages:snapshots.map(variablesAfter=>({variablesAfter})),variables:snapshots.at(-1)})
const seen = (...snapshots) => encounters(chat(...snapshots))
const find = name => mortalRoster.find(p=>p.name===name)
const woman = find('月姬')

test('mortal roster refresh rechecks old cast appearances without restoring removed entries',()=>{
  const removed=['苏青檀','补月痕','羽洛','擎怒','柳白衣','叶非凡','凌风','姚江雪','勿忘']
  for(const name of removed) assert.equal(find(name),undefined)
  for(const name of ['姚江雪','勿忘','灵儿']) assert.equal(seen(scene(100,true,'同伴',name)).size,0)
  const old={codexRevision:3,codex:removed.map(name=>({name,first:'山村'})),discoveries:[]}
  const met=encounters({...chat(scene(60,true,'无','千问'),scene(80,true,'无','Chatgpt'),scene(0,false)),...old})
  assert.deepEqual([...met.keys()],['千问','ChatGPT'])
  for(const name of met.keys()) assert.equal(find(name).sex,'女')
  assert.equal(met.get('ChatGPT').peak,80)
  assert.equal(seen(scene(100,false,'同伴','ChatGPT')).size,0)
})

test('codex has unique biographies and never unlocks from a regional listing or hidden observer',()=>{
  assert.equal(new Set(mortalRoster.map(p=>p.name)).size,mortalRoster.length)
  assert.ok(mortalRoster.every(p=>p.name && p.bio && p.place && p.region))
  for(const bond of ['旧识','恋人','同伴','未婚道侣','无','未相识','暗中注视/利益寄托','宗祖(幕后破例者)','陌生人','沉睡的太古剑灵']) {
    assert.equal(seen(scene(100,false,bond)).size,0)
  }
  assert.equal(seen(scene(0,true,'陌生人')).get('月姬').first,'山村')
  assert.equal(seen(scene(10,true,'无','诺敏')).get('诺敏·阿勒坦').peak,10)
})

test('cached discoveries survive absence, reload and rewind without leaking into other saves',()=>{
  const before=scene(100,false,'恋人'), first=scene(60), left=scene(0,false)
  left.state.角色面板=[]
  const initial=trackCodex(chat(before))
  const met=trackCodex({...chat(before,first),codex:initial.codex})
  const after=trackCodex({...chat(before,first,left),codex:met.codex})
  assert.deepEqual(initial.codex,[])
  assert.deepEqual(after.codex,trackCodex(chat(before,first,left)).codex)
  assert.equal(encounters(JSON.parse(JSON.stringify(after))).get('月姬').record.好感度,60)
  const rewind=rewindCodex(after,chat(before))
  assert.equal(encounters(rewind).get('月姬').first,'山村')
  assert.equal(encounters(rewind).get('月姬').peak,undefined)
  assert.equal(encounters(trackCodex({...chat(before,left),codex:rewind.codex})).size,1)
  assert.equal(encounters(trackCodex(chat(before,left))).size,0)
  assert.equal(validCodex(after.codex,3),true)
  assert.equal(validCodex(after.codex,1),false)
  assert.equal(validCodex([{name:'月姬',first:'山村',peak:'100'}],3),false)
})

test('presence alone unlocks before a panel exists and repeat appearances preserve first location',()=>{
  const first=scene(0), next=scene(80,true,'同伴','月姬 ')
  first.state.角色面板=[]
  next.state.世界定位.当前场景='城里'
  const opened=trackCodex(chat(first))
  assert.equal(encounters(opened).has('月姬'),true)
  const later=trackCodex({...chat(first,next),codex:opened.codex})
  assert.deepEqual(later.codex,[{name:'月姬',first:'山村',floor:1,peak:80}])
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
