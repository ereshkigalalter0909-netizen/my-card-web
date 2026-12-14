import {test} from 'node:test'
import assert from 'node:assert/strict'
import {places, locate, atlasDetails} from '../src/atlas.ts'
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
