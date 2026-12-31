import { test } from 'node:test'
import assert from 'node:assert/strict'
import { immortalPlaces, immortalLandmarks, spiritLandmarks, atlasDetails, indexAtlas, locate } from '../src/atlas.ts'
import { immortalAliases, immortalCity, immortalLeads, immortalPeople } from '../src/atlas-immortal.ts'
import { immortalPaths } from '../src/atlas-zones.ts'
import characters from '../src/card/immortal-codex.json' with { type:'json' }

const save = () => ({
  世界定位:{当前界域:'仙界',当前场景:'',当前区域:'',当前大域:'',区域人物:[]},
  用户面板:{所属势力:'无'}, 在场人物:[], 剧情标记:{天命主线:[],红尘支线:[]},
})
const site = (name,state=save(),flags={}) => atlasDetails(immortalLandmarks.get(name),state,flags)

test('四大仙域和天渊海的地点、别名、图鉴人物和见闻都有落点',()=>{
  const regions=immortalPlaces.filter(p=>p.major).map(p=>p.name)
  assert.equal(regions.length,5)
  assert.deepEqual(new Set(regions),new Set(Object.keys(immortalPaths)))
  assert.equal(new Set(immortalPlaces.map(p=>p.name)).size,58)
  for (const p of immortalPlaces) {
    assert.equal(p.layer,'仙界')
    assert.ok(regions.includes(p.region))
    assert.ok(p.x>0 && p.x<1672 && p.y>0 && p.y<941 && p.description,p.name)
  }
  for (const [child,parent] of Object.entries(immortalCity)) {
    assert.equal(immortalLandmarks.get(child).region,immortalLandmarks.get(parent).region)
    const state=save()
    state.世界定位.当前场景='仙界·'+parent+'·'+child
    assert.equal(locate(state,immortalLandmarks)?.name,child)
  }
  for (const [alias,canonical] of Object.entries(immortalAliases)) {
    const state=save()
    state.世界定位.当前场景=alias
    assert.equal(locate(state,immortalLandmarks)?.name,canonical,alias)
  }
  const {byPerson}=indexAtlas(save(),{},'仙界')
  for (const {name} of characters) assert.ok(byPerson.has(name),name)
  for (const [name,group] of Object.entries(immortalPeople)) {
    const {people}=site(name)
    for (const person of group.人物志) assert.ok(people.includes(person),person)
  }
  for (const lead of immortalLeads) for (const name of lead.sites)
    assert.equal(new Map(site(name).tasks).get(lead.title)?.status,'线索',name)
})

test('寻人识别尊号，优先采用存档在场位置并过滤路人',()=>{
  const state=save()
  assert.ok(site('灵缘斋').people.includes('颜天婵'))
  assert.ok(!site('灵缘斋',state,{天婵仙子_死亡:true}).people.includes('颜天婵'))
  assert.equal(site('玉清道宫').people.length,8)
  assert.ok(site('玉清道宫').people.includes('李伯阳'))
  state.世界定位.当前场景='天庭洞天·监天塔'
  state.在场人物=[{姓名:'天婵仙子'},{姓名:'店小二'}]
  const {byPerson}=indexAtlas(state,{},'仙界')
  assert.deepEqual(byPerson.get('颜天婵').map(a=>a.place.name),['监天塔'])
  assert.ok(!byPerson.has('店小二'))
  assert.ok(!site('灵缘斋',state).people.includes('颜天婵'))
  assert.equal(locate(state,spiritLandmarks),undefined)
})

test('仙界见闻采用存档进度，灵界与仙界同名道宫按任务地点分开',()=>{
  const state=save()
  state.世界定位.当前界域='灵界'
  state.剧情标记.红尘支线=[
    {标题:'茶楼里的异闻',提示:'已查明',状态:'已完成'},
    {标题:'访七子',提示:'前往灵威仙域·玉清道宫',状态:'进行中'},
    {标题:'送信',提示:'前往灵界·玉清道宫',状态:'进行中'},
    {标题:'旧地',提示:'前往玉清道宫',状态:'进行中'},
  ]
  assert.deepEqual(new Map(site('夏禾城',state).tasks).get('茶楼里的异闻'),{status:'已完成',hint:'已查明'})
  const immortal=new Map(site('玉清道宫',state).tasks)
  const spirit=new Map(atlasDetails(spiritLandmarks.get('玉清道宫'),state,{}).tasks)
  assert.ok(immortal.has('访七子') && !spirit.has('访七子'))
  for (const name of ['送信','旧地']) assert.ok(spirit.has(name) && !immortal.has(name))
})

test('仙界细分地点各有独立坐标和说明，别名不会覆盖地标',()=>{
  assert.equal(new Set(immortalPlaces.map(p=>[p.x,p.y].join(','))).size,immortalPlaces.length)
  for (const p of immortalPlaces) {
    assert.equal(immortalLandmarks.get(p.name),p)
    assert.ok(!Object.hasOwn(immortalAliases,p.name),p.name)
  }
  for (const [name,parent] of Object.entries(immortalCity)) {
    const p=immortalLandmarks.get(name)
    const area=immortalLandmarks.get(parent)
    assert.equal(p.kind,'C')
    assert.equal(area.kind,'A')
    assert.notEqual(p.description,area.description,name)
    assert.ok(Math.hypot(p.x-area.x,p.y-area.y)>15,name)
  }
  const state=save()
  state.世界定位.当前场景='灵威仙域 · 天庭洞天 · 宿命星轮殿'
  assert.equal(locate(state,immortalLandmarks).name,'宿命星轮殿')
  for(const [name,home] of [['大羿','玄石草庐'],['真武残念','云海朴观'],['宸昭元皇','玄龙殿'],['羿灼华','曜阳正殿']]){
    assert.ok(site(home).people.includes(name),home)
    assert.ok(site(immortalCity[home]).people.includes(name),home)
  }
  state.剧情标记.天命主线=[{标题:'问残阳',提示:'到仙界·朱明仙域·残阳坛查看金链',状态:'进行中'}]
  for(const name of ['朱明仙域','衔日神殿','残阳坛'])assert.ok(new Map(site(name,state).tasks).has('问残阳'), name)
  assert.ok(!new Map(site('停舟天台',state).tasks).has('问残阳'))
})
