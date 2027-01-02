import test from 'node:test'
import assert from 'node:assert/strict'
import { freshBuild, validBuild, draw, spent, aptitude, physiques, powers, tiers, speed, craftChance, budgets } from '../src/creation.ts'
import { formulas, ingredient } from '../src/formulas.ts'
import { currentCultivation } from '../src/sillytavern/cultivation.ts'
import world from '../src/card/world.json' with {type:'json'}
import openings from '../src/card/openings.json' with {type:'json'}

test('DIY budgets, optional talents and attribute bounds',()=>{
  assert.deepEqual(budgets,{简单:99999,困难:1000,真实修仙:500,全员恶仙:200})
  assert.deepEqual(tiers.map(k=>Object.keys(powers[k]).length),[30,20,10,5])
  const b=freshBuild()
  assert(validBuild(b,'全员恶仙'))
  b.talents=Object.keys(powers.黄).slice(0,3)
  assert.equal(spent(b),150)
  assert(validBuild(b,'全员恶仙'))
  b.stats.智力=71
  assert(!validBuild(b,'全员恶仙'))
  b.stats.智力=19
  assert(!validBuild(b))
  b.stats.智力=100
  b.talents.push('道法通玄')
  assert(!validBuild(b))
  b.talents=['强运','强运']
  assert(!validBuild(b))
})
test('draws cost 20, selected body is free, weights apply on base',()=>{
  assert.equal(Object.keys(physiques).length,10)
  assert.equal(Object.values(aptitude).reduce((a,g)=>a+g[1],0),100)
  const b=draw(draw(freshBuild(),0.989),0.99)
  assert.equal(b.grade,'十绝体')
  assert(!validBuild(b))
  b.body=Object.keys(physiques)[0]
  assert(validBuild(b))
  assert.equal(spent(b),40)
  assert.equal(spent({...b,useRoll:false}),640)
  b.talents=['天赋卓绝']
  assert.equal(speed(b),2.7)
  assert.equal(speed({...b,grade:'甲'}),2.4)
  assert.equal(speed({...b,grade:'甲',talents:['道法通玄']}),2.6)
  assert.equal(speed({...b,grade:'丁',talents:['吐纳有方']}),0.6)
  assert.equal(speed({...b,grade:'丁'}),0.7)
})
test('cultivation rates match for chosen and rolled aptitudes',()=>{
  for(const [grade,rate,roll] of [['丁',0.5,0],['丙',1,0.5],['乙',1.4,0.8],['甲',1.8,0.94],['十绝体',2,0.99]]){
    assert.equal(speed({...freshBuild(),grade}),rate)
    assert.equal(speed(draw(freshBuild(),roll)),rate)
  }
})
test('alchemy uses rank, age and additive chance modifiers',()=>{
  assert.equal(formulas.length,71)
  assert(formulas.every(r=>r.成丹率>0&&r.成丹率<100&&Object.keys(r.药材).every(k=>k in r.年份)))
  assert.deepEqual(ingredient('青灵芝（三千年）'),{name:'青灵芝',years:3000})
  assert.equal(craftChance(25,{talents:['炼道宗师']}),60)
  assert.equal(craftChance(17,{talents:['丹鼎宗师']}),100)
  assert.equal(craftChance(90,{talents:['炼道宗师']},'炼器'),100)
})
test('retire unconditional cultivation bonuses from old publisher templates and bundled starts',()=>{
  const entries=[
    {comment:'{{user}}天才修炼加成',content:'旧设定'},
    {comment:'<判定协议>',content:'强制套用世界书 [{{user}}天才修炼加成]：\n  * 炼体→元婴：判定值无条件 +50。\n4. 战斗'},
    {comment:'困难难度cot',content:'严格套用 天才修炼加成（炼体至元婴 +50）；但必须守恒伤势与资源约束'},
    {comment:'人杰',content:'门内天才'}
  ]
  const out=currentCultivation(entries)
  assert.equal(out.length,3)
  assert.match(out[0].content,/4\. 战斗/)
  assert.match(out[1].content,/伤势与资源约束/)
  assert.equal(out[2],entries[3])
  assert.doesNotMatch(JSON.stringify([out,world,openings]),/天才修炼加成|判定值无条件|昔日天才\{\{user\}\}|你昔年天资卓绝/)
})
