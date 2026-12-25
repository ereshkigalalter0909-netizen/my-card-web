import { test } from 'node:test'
import assert from 'node:assert/strict'
import { YEAR, dateOf, parseDay, vitality, fields, stage, type Fields } from '../src/calendar.ts'
import { actions, create, occupied, closed, initChronicle, advanceEvents, validChronicle, type Kind } from '../src/worldEvents.ts'
import { guide, settle, stones, localSeason } from '../src/chronicle.ts'

function game(kind?:Kind, seed=2){
  let raw:Fields={世界定位:{时间:'苍玄历4500年1月1日 辰时',当前界域:'灵界',当前大域:'皞荼大陆',当前场景:'小城'},
    用户面板:{修为境界:'筑基初期',持有物品:{灵石:{数量:100}}},
    角色面板:{巴尔:{好感度:100},新惛飏:{好感度:100},绯晏圣祖:{好感度:100}}}
  let c=initChronicle(raw,20,seed)
  if(kind)c.current=create(c,kind,c.day)
  function step(text:string, report:Fields={}, patch:Fields={}){
    const draft={...structuredClone(raw),天道结算:report,...patch}
    const warnings:string[]=[]
    c=settle(raw,draft,c,20,text,warnings)
    raw=draft
    assert.ok(validChronicle(JSON.parse(JSON.stringify(c))))
    assert.ok(!('天道结算' in raw))
    return warnings
  }
  function fall(name:string,extra:Fields={}){
    return step('尘埃落定。',{}, {剧情标记:{...fields(raw.剧情标记),[name+(name.endsWith('军')?'_溃灭':'_死亡')]:true,...extra}})
  }
  return {step,fall, battle:(target:string,text='我斩杀了'+target)=>step(text,{战果:target}),
    get current(){return c},get raw(){return raw},get world(){return fields(raw.世界定位)},
    get player(){return fields(raw.用户面板)},get bag(){return fields(fields(raw.用户面板).持有物品)}}
}
test('历法、四季、寿元与修为补差，保留时辰，既往快照不变',()=>{
  for(let n=0;n<YEAR;n++)assert.equal(parseDay(dateOf(4500*YEAR+n).label),4500*YEAR+n)
  assert.equal(parseDay('苍玄历4500年2月29日'),undefined)
  assert.deepEqual([1,4,7,10].map(m=>dateOf(parseDay('4500年'+m+'月1日')!).season),['冬','春','夏','秋'])
  const g=game(), old=g.current
  g.step('一年过去',{经过天数:YEAR})
  g.step('闭关至筑基后期',{经过天数:10},{用户面板:{...g.player,修为境界:'筑基后期'}})
  assert.equal(g.world.时间,'苍玄历4524年1月1日 辰时')
  assert.equal(g.player.年龄,44)
  assert.equal(g.player.剩余寿元,256)
  assert.equal(old.day,4500*YEAR)
  g.step('重伤跌境',{},{用户面板:{...g.player,修为境界:'炼体期'}})
  g.step('重修',{},{用户面板:{...g.player,修为境界:'筑基后期'}})
  assert.equal(g.current.day,4524*YEAR)
  assert.equal(vitality(old,'真仙').left,null)
  assert.equal(stage('三转蛊师')?.life,800)
  assert.equal(stage('渡劫后期')?.life,300000)
  assert.equal(validChronicle({...old,next:{unknown:1}}),false)
})
test('时间跨度与绝对日期取较大者，已有时间不再累加',()=>{
  const g=game()
  g.step('一晃三十年',{经过天数:3*YEAR},{世界定位:{...g.world,时间:'苍玄历4530年1月1号'},用户面板:{...g.player,修为境界:'筑基后期'}})
  g.step('旧日期',{},{世界定位:{...g.world,时间:'苍玄历4500年1月1日'}})
  assert.equal(g.current.day,4530*YEAR)
})
test('同档抽签固定，两场首次入侵互斥，未解决时陨星延后，事后留缓冲',()=>{
  const kinds=new Set()
  for(let seed=0;seed<32;seed++){
    const g=game(undefined,seed)
    g.step('闭关',{经过天数:1700*YEAR})
    const c=g.current,e=c.current!
    assert.equal(c.fallen,true)
    assert.ok(c.first>=5500&&c.first<=5700)
    assert.equal(c.first,game(undefined,seed).current.first)
    assert.equal(c.next.star,6100*YEAR)
    assert.equal(c.next.breach??c.next.frost,undefined)
    assert.equal(c.past.filter(x=>x.kind==='yin').length,1)
    assert.equal(new Set(e.goals).size,e.kind==='frost'?2:3)
    kinds.add(e.kind)
    for(const name of e.goals)g.fall(name,name==='玄晦'?{玄晦_命匣已毁:true}:{})
    assert.equal(g.current.current?.kind,undefined)
    g.step('调养',{经过天数:10*YEAR-1})
    assert.equal(g.current.current?.kind,undefined)
    g.step('再度闭关',{经过天数:50*YEAR})
    assert.equal(g.current.current?.kind,'star')
  }
  assert.deepEqual(kinds,new Set(['breach','frost']))
})
test('阴罗按时干预可阻止北境崩溃，超长跳年也不重开',()=>{
  const g=game()
  g.world.当前界域='凡界'
  g.step('闭关',{经过天数:200*YEAR})
  assert.equal(g.current.current?.kind,'yin')
  g.battle('破除血祭','我破除血祭，救回百姓。')
  g.current.day+=1000000*YEAR
  advanceEvents(g.current)
  assert.ok(!g.current.fallen)
  assert.ok(g.current.past.length<=36)
  assert.ok(!g.current.next.yin)
})
test('收入与购买原子结算，拒绝报价、余额不足和模型重复改包',()=>{
  const g=game()
  const row={物品:'愈血丹',数量:2,总价:20}
  const patch={用户面板:{...g.player,持有物品:{灵石:{数量:999},愈血丹:{数量:5}}}}
  g.step('卖出灵草获得三十灵石。花费二十灵石买下愈血丹。',{灵石收入:30,交易:[row]},patch)
  assert.equal(stones(g.raw),110)
  assert.equal(fields(g.bag.愈血丹).数量,2)
  g.step('老板报价二十灵石，准备买下愈血丹。',{交易:[row]})
  g.step('花费五百灵石买下愈血丹。',{交易:[{...row,总价:500}]})
  assert.equal(stones(g.raw),110)
  assert.equal(fields(g.bag.愈血丹).数量,2)
  g.step('我又花了二十灵石买下愈血丹。',{交易:[row]})
  assert.equal(fields(g.bag.愈血丹).数量,4)
  g.bag.归年延寿丹={数量:1}
  g.step('我服下归年延寿丹。')
  g.step('我服下归年延寿丹。')
  assert.equal(g.current.bonus,60)
})
test('兽潮时海禁、封城和药价同时生效，解封后恢复',()=>{
  const g=game('tide')
  const city=closed(g.current.current)[0]
  const patch={世界定位:{...g.world,当前大域:'南皋大陆',当前场景:city}}
  g.step('乘船航行，成功突围。',{},patch)
  assert.equal(g.world.当前场景,'小城')
  g.step('通过传送阵抵达。',{},patch)
  assert.equal(g.world.当前场景,'小城')
  g.step('通过传送阵抵达并成功突围。',{},patch)
  assert.equal(g.world.当前场景,city)
  const buy=()=>g.step('花费灵石买下愈血丹。',{交易:[{物品:'愈血丹',数量:1,总价:10}]})
  buy()
  assert.equal(stones(g.raw),70)
  g.step('休息一年',{经过天数:YEAR})
  buy()
  assert.equal(stones(g.raw),60)
})
test('秘境须亲临，奖励只发一次',()=>{
  const g=game('spirit'),e=g.current.current!,name=e.prize!
  g.battle('寻获遗珍','我获得了'+name)
  assert.equal(g.bag[name],undefined)
  g.world.当前场景=e.place
  g.battle('寻获遗珍','我获得了'+name)
  g.battle('寻获遗珍','我获得了'+name)
  assert.equal(fields(g.bag[name]).数量,1)
})
test('霜将驻地常冬，玄晦命匣未破则不算击杀',()=>{
  const g=game('frost')
  g.current.current!.goals=['玄晦','陆沉霜']
  g.world.当前场景='镇霜长关'
  assert.equal(localSeason(g.current,g.world).season,'常冬')
  g.fall('玄晦')
  assert.equal(g.current.current!.done.length,0)
  g.step('命匣已碎。',{},{剧情标记:{玄晦_死亡:true,玄晦_命匣已毁:true}})
  g.fall('陆沉霜')
  assert.equal(localSeason(g.current,g.world).season,'冬')
})
test('正面战线有前置，满好感可牵制和收复，重建一百年',()=>{
  const g=game('star')
  fields(fields(g.raw.角色面板).新惛飏).好感度=99
  const choices=actions(g.current.current!,g.raw,g.current.day)
  assert.ok(!choices.includes('惛飏牵制')&&!choices.includes('陨星圣祖'))
  g.battle('陨星圣祖')
  g.battle('断岳魔将','尝试出战，未能击败断岳魔将')
  assert.equal(g.current.current!.done.length,0)
  g.battle('绯晏牵制','绯晏出兵牵制魔将')
  g.step('战事持续',{经过天数:2*YEAR})
  assert.equal(occupied(g.current.current!,g.current.day).length,1)
  g.battle('收复镇渊寒溟城','收复镇渊寒溟城')
  g.fall('沉渊魔将')
  g.fall('斯瑞格斯')
  assert.equal(g.current.current,undefined)
  assert.equal(g.current.ruins.镇渊寒溟城,g.current.day+100*YEAR)
  g.step('重建',{经过天数:100*YEAR})
  assert.deepEqual(g.current.ruins,{})
})
test('巴尔斩首强制接争位，扶立与三方联姻两种结局',()=>{
  for(const ruler of ['巴尔','主角']){
    const g=game('star')
    g.battle('斩魔密谈','巴尔与陨星圣祖密谈。')
    g.fall('陨星圣祖')
    assert.equal(g.current.current?.kind,'crown')
    g.world.当前界域='魔界'
    if(ruler==='主角')g.battle('联姻自立','与圣祖联姻，我登基。')
    else{
      for(const name of ['惛飏','绯晏']){g.fall(name);g.fall(name+'军')}
      g.battle('巴尔登基','巴尔登基。')
    }
    assert.equal(g.current.ruler,ruler)
    assert.match(guide(g.current,g.raw,''),/永结盟好/)
  }
})
test('战果只计本轮新状态，排除重名片段、传闻、濒死与旧标记，同人只计一次',()=>{
  const g=game('star')
  g.raw.剧情标记={断岳魔将_死亡:true}
  g.step('我斩杀了焚羽魔将。',{战果:'焚羽魔将'},{在场人物:{焚羽魔将:{当前状态:'濒死'},小沉渊魔将:{当前状态:'死亡'}}})
  assert.deepEqual(g.current.current?.done,[])
  g.step('战报送达。',{},{在场人物:{新焚羽魔将:{当前状态:'阵亡'},焚羽魔将:{死亡:true}},角色面板:{沉渊魔将:{战斗状态:'战败'}}})
  assert.deepEqual(g.current.current?.done,['焚羽魔将','沉渊魔将'])
  g.step('诸将离场。',{},{在场人物:{},角色面板:{}})
  assert.equal(g.current.current?.done.length,2)
})
test('军团与统领可混合结算，同轮击溃三军直接结束',()=>{
  const g=game('breach')
  g.step('捷报。',{},{在场人物:{裂隙先锋统领:{当前状态:'战败'},蚀魂统领:{当前状态:'阵亡'}},剧情标记:{玄甲后军_溃灭:true}})
  assert.equal(g.current.current,undefined)
  assert.equal(g.current.past.at(-1)?.done.length,3)
})
test('密谈斩首战败不算击杀，陨星真名死亡后才触发争位',()=>{
  const g=game('star')
  g.battle('斩魔密谈','巴尔与陨星圣祖密谈。')
  g.step('斯瑞格斯败退。',{},{在场人物:{斯瑞格斯:{当前状态:'战败'}}})
  assert.equal(g.current.current?.kind,'star')
  g.fall('斯瑞格斯')
  assert.equal(g.current.current?.kind,'crown')
})
test('缺少交易明细时不能白拿商品，拒绝同回合的未成交物品',()=>{
  const g=game()
  const patch={用户面板:{...g.player,持有物品:{灵石:{数量:70},愈血丹:{数量:1},竹简:{数量:1}}}}
  g.step('我花费三十灵石买下愈血丹。朋友送我竹简。',{},patch)
  assert.equal(g.bag.愈血丹,undefined)
  assert.equal(stones(g.raw),100)
  assert.equal(fields(g.bag.竹简).数量,1)
  g.step('我花费三十灵石买下剑。愈血丹未成交。',{交易:[{物品:'愈血丹',数量:1,总价:30}]})
  assert.equal(g.bag.愈血丹,undefined)
  assert.equal(stones(g.raw),100)
})
