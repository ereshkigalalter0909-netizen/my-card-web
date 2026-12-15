import {test} from 'node:test'
import assert from 'node:assert/strict'
import {ensureCodex,profiles,rewindCodex,trackCodex} from '../src/codex.ts'
import {collectionList,introduction,validDiscoveries} from '../src/catalog.ts'

function scene(state={},cardData={}) {
  return {state:{
    世界定位:{当前界域:'凡界',当前场景:'药谷',当前区域:'南疆'},
    用户面板:{},在场人物:[],角色面板:[],灵兽面板:[],...state,
  },cardData}
}
const save=(...list)=>({messages:list.map(variablesAfter=>({variablesAfter})),variables:list.at(-1)})

test('仙僵由任一面板解锁，只出现一次，普通人物仍须在场',()=>{
  const spirit={名称:'本命仙僵·幽蘅',类型:'本命仙僵'}
  for(const state of [{在场人物:[{姓名:'幽蘅'}]},{灵兽面板:[spirit]},
    {在场人物:[{姓名:'幽蘅'}],灵兽面板:[spirit]}]){
    const chat=trackCodex(save(scene({...state,角色面板:[{姓名:'月姬',好感度:80}]})))
    assert.deepEqual(chat.codex.map(c=>c.name),['幽蘅'])
    assert.deepEqual(chat.discoveries,[])
  }
  for(const name of ['幽蘅','降尘','殷姤','涵妭','逅卿']) assert.equal(profiles.find(p=>p.name===name).sex,'女')
  const beast=scene({灵兽面板:[{名称:'赤羽',类型:'契约灵兽',介绍:'火鸟'},{名称:'无尘',类型:'仙僵'}]},
    {灵兽面板:{无尘:{性别:'男',类型:'仙僵'}}})
  const chat=trackCodex(save(beast))
  assert.equal(chat.codex[0].profile.sex,'男')
  assert.deepEqual(chat.discoveries.map(e=>e.name),['赤羽'])
})

test('物品耗尽、卸下、换功法和跨界后保留首次地点与记录',()=>{
  const got=scene({用户面板:{本命法宝:'勿忘剑(封印)',主修功法:['《归息篇》'],背包:{
    丹药:[{名称:'小还元丹',数量:1}],材料:[{名称:'凝露草',数量:1},{名称:'铁矿',数量:1}],
  }}},{用户面板:{持有物品:{青灵芝:{数量:0},凝露草:{数量:1,品阶:'一品',作用:'入药'}},
    功法:{主修功法:{名称:'归息篇',特效:'收敛气息'}},法宝:{本命法宝:{名称:'勿忘剑',品阶:'天阶'}}}})
  const later=scene({世界定位:{当前界域:'灵界',当前场景:'剑山'},用户面板:{装备栏:['勿忘剑'],辅修功法:['归息篇']}})
  const first=trackCodex(save(got))
  const kept=trackCodex({...first,...save(got,later)})
  assert.equal(kept.discoveries.length,4)
  assert.ok(kept.discoveries.every(e=>e.realm==='凡界'&&e.first==='药谷'))
  assert.equal(kept.discoveries.find(e=>e.name==='归息篇').detail,'收敛气息')
  const herbs=collectionList(kept.discoveries,'凡界','灵药鉴赏')
  assert.equal(herbs.filter(e=>e.item).length,2)
  assert.match(introduction(herbs.find(e=>e.name==='凝露草').item),/回灵丹/)
  assert.equal(herbs.find(e=>e.name==='青灵芝').item,undefined)
  assert.ok(validDiscoveries(kept.discoveries))
  assert.ok(!validDiscoveries([{...kept.discoveries[0],realm:'其他'}]))
})

test('只有人物索引的旧存档补录历史，回退仍保留，新存档独立',()=>{
  const empty=scene()
  const items=scene({用户面板:{本命法宝:'无',主修功法:['无'],背包:{未装备法宝:[{名称:'魂幡'}]}}},
    {用户面板:{功法:{主修功法:{名称:'',品阶:'未知'}},持有物品:{玄灵诀:{类型:'功法'},朱果:{类型:'灵果'}}}})
  const legacy=ensureCodex({...save(empty,items,empty),codex:[]})
  const back=rewindCodex(legacy,save(empty))
  assert.deepEqual(back.discoveries.map(e=>e.name).sort(),['玄灵诀','朱果','魂幡'].sort())
  assert.deepEqual(ensureCodex(save(empty)).discoveries,[])
  assert.equal(ensureCodex(legacy),legacy)
})
