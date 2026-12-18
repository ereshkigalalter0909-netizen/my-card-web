import {test} from 'node:test'
import assert from 'node:assert/strict'
import {chapters,encounters,ensureCodex,mortalRoster,profiles,rewindCodex,trackCodex} from '../src/codex.ts'
import {collectionList,introduction,medicineType,validDiscoveries} from '../src/catalog.ts'

function scene(state={},cardData={}) {
  return {state:{
    世界定位:{当前界域:'凡界',当前场景:'药谷',当前区域:'南疆'},
    用户面板:{},在场人物:[],角色面板:[],灵兽面板:[],...state,
  },cardData}
}
const save=(...list)=>({messages:list.map(variablesAfter=>({variablesAfter})),variables:list.at(-1)})

test('灵药鉴赏分卷保留丹方条目和旧存档中已耗尽的物品分类',()=>{
  const list=all=>collectionList(all,'凡界','灵药鉴赏')
  const names=(all,type)=>list(all).filter(e=>medicineType(e)===type).map(e=>e.name)
  assert.equal(names([],'药草').length,50)
  assert.equal(names([],'丹药').length,20)
  assert.equal(new Set(list([]).map(e=>e.name)).size,70)
  const got=scene({用户面板:{背包:{丹药:[{名称:'玉露',数量:1}]}}},
    {用户面板:{持有物品:{玉露:{类型:'丹药'},山牡丹:{类型:'药草'}}}})
  const history=save(got,scene())
  const old=trackCodex(history).discoveries.map(e=>({...e,medicine:undefined}))
  const updated=ensureCodex({...history,codexRevision:4,codex:[],discoveries:old})
  assert.ok(validDiscoveries(updated.discoveries))
  assert.deepEqual(names(updated.discoveries,'药草'),['山牡丹',...names([],'药草')])
  assert.deepEqual(names(updated.discoveries,'丹药'),['玉露',...names([],'丹药')])
  assert.equal(list(updated.discoveries).filter(e=>e.item).length,2)
})

test('新丹方记载适用境界、材料、药效与禁忌，药草反查丹方',()=>{
  const item=name=>({name,realm:'凡界',kind:'灵药鉴赏',detail:''})
  assert.match(introduction(item('破障丹')),/元婴期[\s\S]*一生只能服用一次[\s\S]*天枢芝、碎星苔、鎏光草、曦光花/)
  assert.match(introduction(item('绎云丹')),/汐澜草、朔月瑾、玄水莲、云苓穗、素缨草、青琅玕、忘忧草/)
  assert.match(introduction(item('云苓穗')),/凝元丹、绎云丹、净秽丹/)
  assert.match(introduction(item('归年延寿丹')),/六十年/)
})

test('凡界宗门、人物和秘境的藏品默认上锁，地名、持有者在场及介绍文字不解锁藏品',()=>{
  const source=scene({在场人物:[{姓名:'柳飞絮'},{姓名:'古月阴荒'}],
    世界定位:{当前界域:'凡界',当前场景:'深渊龙宫'},角色面板:[{姓名:'九婴'}]},
    {用户面板:{持有物品:{地图:{描述:'明清灵镜、沧溟玄蛟、御兽诀'},问天剑:{数量:0}}}})
  const chat=trackCodex(save(source))
  assert.deepEqual(chat.discoveries,[])
  for(const [kind,names] of Object.entries({
    灵兽:['九婴','沧溟玄蛟','赤霄雷蛟','殷凫','天鹏'],
    法器鉴赏:['问天剑','傲雪','明清灵镜','万蛟剑','蟠龙玉','无垠之水'],
    功法鉴赏:['天剑道典','伯阳丹鼎术','御兽诀','乱古帝经','天星寻龙术'],
  })) {
    const list=collectionList([],'凡界',kind)
    assert.equal(new Set(list.map(e=>e.name)).size,list.length)
    assert.ok(list.every(e=>!e.item))
    for(const name of names) assert.ok(list.some(e=>e.name===name),name)
  }
})

test('守关灵兽在场、入灵兽面板皆可解锁，同一只只计一次，不把泛称和仙僵记作新灵兽',()=>{
  const first=scene({在场人物:[{姓名:'九婴'},{姓名:'上古灵兽'},{姓名:'卫阚骁'}]},
    {在场人物:{'赤霄雷蛟（雌）':{}}})
  const next=scene({灵兽面板:[{名称:'赤霄雷蛟',类型:'契约灵兽',介绍:'与我结契'},
    {名称:'沧溟玄蛟(雄)',类型:'契约灵兽'},{名称:'降尘',类型:'仙僵'}]})
  const chat=trackCodex(save(first,next,scene()))
  const list=collectionList(chat.discoveries,'凡界','灵兽')
  assert.deepEqual(list.filter(e=>e.item).map(e=>e.name),['九婴','赤霄雷蛟','沧溟玄蛟'])
  assert.equal(list.filter(e=>e.name==='赤霄雷蛟').length,1)
  assert.equal(list[1].item.source,'在场人物')
  assert.match(introduction(list[1].item),/深渊龙宫.*\n与我结契/)
  assert.equal(list[2].item.source,'灵兽面板')
})

test('旧存档回查秘宝、无分类藏品和有注释的法宝，按真名归并，保留原有记录',()=>{
  const got=scene({用户面板:{背包:{未装备法宝:[{名称:'无字天书(参透并化用他人功法招式)'}]}}},
    {用户面板:{持有物品:{明清灵镜:{类型:'秘宝',作用:'映照前世'},'《天剑道典》':{数量:1},紫金葫芦:{}},
      功法:{辅修功法:{太初弑天剑典:{特效简述:'凝剑元'}}},神通:{'逆乱·十三斩诀':{效果:'已解封前三斩'}}}})
  const old={realm:'凡界',kind:'法器鉴赏',name:'无字天书(参透并化用他人功法招式)',source:'未装备法宝',grade:'古宝',first:'药谷',detail:''}
  const chat=ensureCodex({...save(got,scene()),codexRevision:2,codex:[],discoveries:[old]})
  const gear=collectionList(chat.discoveries,'凡界','法器鉴赏')
  assert.deepEqual(gear.filter(e=>e.item).map(e=>e.name).sort(),['明清灵镜','紫金葫芦','无字天书'].sort())
  assert.equal(gear.filter(e=>e.name.startsWith('无字天书')).length,1)
  assert.equal(gear.find(e=>e.name==='无字天书').item.grade,'古宝')
  const arts=collectionList(chat.discoveries,'凡界','功法鉴赏')
  assert.deepEqual(arts.filter(e=>e.item).map(e=>e.name),['天剑道典','太初弑天剑典','逆乱·十三斩诀'])
  assert.match(introduction(arts[1].item),/神斩.*\n凝剑元/)
  assert.match(introduction(arts[2].item),/已解封前三斩/)
  assert.equal(ensureCodex(chat),chat)
  assert.deepEqual(ensureCodex(save(scene())).discoveries,[])
})

test('仅解锁固定名册人物，含性别与介绍的临时角色和旧存档动态卡都不进入图鉴',()=>{
  const extra={姓名:'过路人',性别:'女',介绍:'过路客商'}
  const state=scene({在场人物:[extra,{姓名:'天宁'},{姓名:'天蝶'}],角色面板:[{姓名:'张仇',好感度:100}]})
  const chat=trackCodex(save(state))
  assert.deepEqual(chat.codex.map(e=>e.name),['天蝶'])
  const old={name:'过路人',first:'药谷',profile:{realm:'凡界',name:'过路人',sex:'女',bio:'过路客商',region:'南疆',place:'药谷'}}
  assert.deepEqual([...encounters({...chat,codex:[...chat.codex,old]}).keys()],['天蝶'])
  assert.deepEqual(chapters(old.profile,{peak:100}),[])
  assert.deepEqual(chapters(mortalRoster.find(p=>p.name==='天蝶'),{peak:100}),[])
})

test('旧版名册回查确实在场的宗门与城镇人物，不清空已解锁记录，也不解锁其他界域',()=>{
  const start=scene({在场人物:['张仇','昙鸾','莲隐师太','天蝶','梦涵'].map(姓名=>({姓名}))})
  const later=scene({世界定位:{当前场景:'山巅',当前界域:'灵界'},在场人物:[{姓名:'月姬'}],用户面板:{本命法宝:'井中月'}})
  const legacy={...save(start,later),codex:[{name:'苏媚儿',first:'山谷'}],discoveries:[]}
  const upgraded=ensureCodex(legacy)
  assert.deepEqual([...encounters(upgraded).keys()],['张仇','昙鸾菩萨','莲隐师太','天蝶','苏媚儿'])
  assert.deepEqual(upgraded.discoveries,[])
  assert.equal(ensureCodex(upgraded),upgraded)
})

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
  assert.deepEqual(chat.codex,[])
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
