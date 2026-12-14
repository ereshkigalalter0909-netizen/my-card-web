import {test} from 'node:test'
import assert from 'node:assert/strict'
import {places, locate, atlasDetails, indexAtlas} from '../src/atlas.ts'
import entries from '../src/card/world.json' with {type:'json'}

const state = {
  世界定位:{当前界域:'凡界',当前大域:'南疆',当前区域:'十万大山',当前场景:'万蛊噬龙窟入口',区域人物:[]},
  用户面板:{所属势力:'无'},在场人物:[{姓名:'月姬'}],
  剧情标记:{天命主线:[],红尘支线:[{标题:'探查异动',提示:'前往酒泉城',状态:'进行中'}]}
}
const details=(name,flags={})=>atlasDetails(places.find(p=>p.name===name),state,entries,flags)
test('map coordinates and unique keys',()=>{
  assert.equal(new Set(places.map(p=>p.name)).size,places.length)
  assert.ok(places.every(p=>p.x>0 && p.x<1672 && p.y>0 && p.y<941 && p.description))
})
test('current scene wins over region and only locates the mortal realm',()=>{
  assert.equal(locate(state).name,'万蛊噬龙窟')
  assert.equal(locate({...state,世界定位:{...state.世界定位,当前界域:'灵界'}}),undefined)
  assert.deepEqual(details('万蛊噬龙窟').people,['月姬'])
  assert.ok(details('南疆').people.includes('月姬'))
  assert.ok(!details('北原').people.includes('月姬'))
})
test('lore leads, flags and saved tasks remain distinct',()=>{
  const tasks=new Map(details('酒泉城').tasks)
  assert.equal(tasks.get('西漠佛魔暗流').status,'线索')
  assert.equal(tasks.get('探查异动').status,'进行中')
  assert.equal(details('常夜幕府',{东瀛_专属事件状态:2}).tasks[0][1].status,'已完成')
  assert.ok(details('神锻天宫').people.includes('罗元'))
  assert.ok(details('碧血洞').tasks.length)
})
test('recruitment, tournament and local profiles use distinct groups',()=>{
  const gate=details('登仙台')
  const arena=details('中州论道台')
  assert.ok(gate.people.includes('裴清婉') && gate.people.includes('夜千泷'))
  assert.equal(gate.associations.get('裴清婉').source,'事件')
  assert.equal(arena.associations.get('梦涵').source,'事件')
  assert.ok(!arena.people.includes('裴清婉'))
  assert.ok(details('玉清道宫').people.includes('姚江雪'))
  assert.ok(!details('天剑圣地').people.includes('李穆魁'))
  assert.ok(!details('玉清道宫').people.includes('张霄云'))
  assert.ok(!details('东海龙宫').tasks.some(([title])=>title==='深渊龙宫'))
})
test('short titles, shared profiles and landmark aliases are resolved',()=>{
  const index=indexAtlas(state,entries,{})
  for(const [site,names] of [
    ['腾格里汗国',['托娅·阿勒坦','诺敏·阿勒坦','博萨月']],
    ['张家城',['张心慈','张夜麟','张百辟','素手医师']],
    ['药神谷',['苏青檀','张仇']],['阴罗宗',['将臣','旱魃']],
    ['风雪神山',['三月']],['北原王家',['王腾']],['白虎都城',['白令仪']],
  ]) {
    for (const name of names) assert.ok(index.byPerson.get(name)?.some(link=>link.place.name===site),name)
  }
  assert.equal(index.landmarks.get('城南破庙')?.name,'百毒城')
  assert.equal(index.landmarks.get('洗剑池')?.name,'天剑圣地')
  assert.ok(!index.byPerson.has('张夜麟、张百辟'))
  assert.ok(!index.byPerson.has('七老问情试炼'))
  for(const [name,links] of index.byPerson) {
    assert.equal(new Set(links.map(x=>x.place)).size,links.length,name)
    for(const {place} of links) assert.ok(atlasDetails(place,state,entries,{},index).people.includes(name),name)
  }
})
test('a current save outranks a title, aliases and event sites, with deaths respected',()=>{
  const current={...state,世界定位:{...state.世界定位,区域人物:[
    {姓名:'托娅',当前位置:'万蛊集市'}, {姓名:'月姬',当前位置:'酒泉城'},
    {姓名:'林微月',当前位置:'清和仙都'},
  ]}}
  const index=indexAtlas(current,entries,{罗元_死亡:true})
  assert.deepEqual(index.byPerson.get('托娅·阿勒坦').map(x=>x.place.name),['百毒城'])
  assert.deepEqual(index.byPerson.get('月姬').map(x=>x.source),['在场'])
  assert.deepEqual(index.byPerson.get('林微月').map(x=>x.place.name),['清和仙都'])
  assert.equal(index.byPerson.has('罗元'),false)
})
test('edits to published mappings are read as data, including quoted JSON keys',()=>{
  const book=[
    {comment:'世界事件触发器',content:"var RECRUIT_MAP = {'青丘国':'访客'}; var ALL_REPS = ['访客'];"},
    {comment:'区域加载',content:'var SPECIAL_TITLE_MAP = {"小筑":"凡界-药神谷"};'},
    {comment:'动态内容控制权',content:'var zoneToChars = [{"pattern":["小筑"], "chars":["来客"]},{"pattern":["青丘国"],"chars":["灵客"],"lingOnly":true}]; throw Error("must never execute")'},
  ]
  const {byPerson}=indexAtlas(state,book,{})
  assert.deepEqual(byPerson.get('访客').map(a=>a.place.name),['青丘国','登仙台'])
  assert.equal(byPerson.get('来客')[0].place.name,'药神谷')
  assert.ok(!byPerson.has('灵客'))
})
