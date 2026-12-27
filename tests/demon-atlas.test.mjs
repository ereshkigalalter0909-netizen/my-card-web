import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demonPlaces, demonLandmarks, spiritLandmarks, atlasDetails, indexAtlas, locate } from '../src/atlas.ts'
import { demonAliases, demonCity, demonLeads, demonPeople } from '../src/atlas-demon.ts'
import { demonPaths } from '../src/atlas-zones.ts'

const save = () => ({
  世界定位:{当前界域:'魔界',当前场景:'',当前区域:'',当前大域:'',区域人物:[]},
  用户面板:{所属势力:'无'}, 在场人物:[], 剧情标记:{天命主线:[],红尘支线:[]},
})
const site = (name,state=save(),flags={}) => atlasDetails(demonLandmarks.get(name),state,flags)

test('魔界大区、城中地点、人物和见闻都有落点',()=>{
  const regions=demonPlaces.filter(p=>p.major).map(p=>p.name)
  assert.equal(regions.length,8)
  assert.deepEqual(new Set(regions),new Set(Object.keys(demonPaths)))
  assert.equal(new Set(demonPlaces.map(p=>p.name)).size,30)
  for(const p of demonPlaces) {
    assert.equal(p.layer,'魔界')
    assert.ok(regions.includes(p.region))
    assert.ok(p.x>0 && p.x<1672 && p.y>0 && p.y<941 && p.description,p.name)
  }
  for(const [child,parent] of Object.entries(demonCity)) {
    assert.equal(demonLandmarks.get(child).region,demonLandmarks.get(parent).region)
  }
  for(const [alias,canonical] of Object.entries(demonAliases)) {
    const state=save()
    state.世界定位.当前场景=alias
    assert.equal(locate(state,demonLandmarks)?.name,canonical,alias)
  }
  for(const [name,group] of Object.entries(demonPeople)) assert.deepEqual(site(name).people,group.人物志)
  for(const lead of demonLeads) for(const name of lead.sites)
    assert.equal(new Map(site(name).tasks).get(lead.title)?.status,'线索',name)
})

test('城池汇总主要人物，尊号、死亡标记和在场位置按存档解析',()=>{
  const state=save()
  assert.deepEqual(site('夜碛城').people.sort(),['幽怜','烬夜圣祖'].sort())
  assert.deepEqual(site('幽骸墟').people.sort(),['斯瑞格斯','绯晏圣祖'].sort())
  assert.deepEqual(site('幽骸墟',state,{陨星圣祖_死亡:true}).people,['绯晏圣祖'])
  state.世界定位.当前场景='夜碛城·涵虚茶寮'
  state.在场人物=[{姓名:'斩星者'},{姓名:'路人'}]
  const {byPerson}=indexAtlas(state,{},'魔界')
  assert.deepEqual(byPerson.get('斯瑞格斯').map(a=>a.place.name),['涵虚茶寮'])
  assert.ok(!byPerson.has('路人'))
  assert.deepEqual(site('幽骸墟',state).people,['绯晏圣祖'])
  assert.equal(locate(state,spiritLandmarks),undefined)
  assert.deepEqual(site('星陨浮空魔宫').people,['斯瑞格斯'])
})

test('任务优先采用存档状态，能按别名定位，明确写出地点时按地点归档',()=>{
  const state=save()
  state.剧情标记.红尘支线=[
    {标题:'茶寮外的眼线',提示:'已查明',状态:'已完成'},
    {标题:'故人相约',提示:'寻找巴尔',状态:'进行中'},
    {标题:'赴约',提示:'代萨洛美前往夜碛城',状态:'进行中'},
  ]
  const tasks=name=>new Map(site(name,state).tasks)
  assert.deepEqual(tasks('夜碛城').get('茶寮外的眼线'),{status:'已完成',hint:'已查明'})
  assert.ok(tasks('烬夜黑曜殿').has('故人相约'))
  assert.ok(tasks('夜碛城').has('赴约'))
  assert.ok(!tasks('万骸归寂殿').has('赴约'))
})

test('两界罅地按任务一侧或当前界域区分，往返任务两端均可见',()=>{
  const state=save()
  const name='两界罅地'
  state.世界定位.当前场景=name
  assert.equal(locate(state,demonLandmarks)?.layer,'魔界')
  state.剧情标记.天命主线=[
    {标题:'入界',提示:'自魔界回到灵界·皞荼大陆·两界罅地'},
    {标题:'破阵',提示:'魔界·两界罅地'},
    {标题:'回返',提示:'由魔界·两界罅地到灵界·两界罅地'},
    {标题:'巡防',提示:'前往两界罅地'},
  ]
  const matches=map=>new Map(atlasDetails(map.get(name),state,{}).tasks)
  for(const [map,other] of [[demonLandmarks,spiritLandmarks],[spiritLandmarks,demonLandmarks]]) {
    const demon=map===demonLandmarks
    assert.equal(matches(map).has('入界'),!demon)
    assert.equal(matches(map).has('破阵'),demon)
    assert.ok(matches(map).has('回返'))
    assert.ok(matches(map).has('巡防'))
    assert.ok(!matches(other).has('巡防'))
    state.世界定位.当前界域='灵界'
  }
})
