import {test} from 'node:test'
import assert from 'node:assert/strict'
import {canonical,chapters,demonRoster,encounters,ensureCodex,matchesProfile,mortalRoster,profiles,rewindCodex,rosterForRealm,spiritRoster,trackCodex,validCodex} from '../src/codex.ts'
import {collectionList,introduction,medicineType,validDiscoveries} from '../src/catalog.ts'
import {spiritPeople} from '../src/atlas-people.ts'
import {demonPeople,demonTitles} from '../src/atlas-demon.ts'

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
    功法鉴赏:['天剑道典','天霜凝脂术','御兽诀','乱古帝经','大罗天罡锻体绝'],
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
  assert.deepEqual(arts.filter(e=>e.item).map(e=>e.name),['天剑道典','太初弑天剑典'])
  assert.match(introduction(arts[1].item),/神斩.*\n凝剑元/)
  assert.ok(!arts.some(e=>e.name==='逆乱·十三斩诀'))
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

test('旧版名册回查确实在场的宗门与城镇人物，保留旧记录并按界域补录藏品',()=>{
  const start=scene({在场人物:['张仇','昙鸾','莲隐师太','天蝶','梦涵'].map(姓名=>({姓名}))})
  const later=scene({世界定位:{当前场景:'山巅',当前界域:'灵界'},在场人物:[{姓名:'月姬'}],用户面板:{本命法宝:'井中月'}})
  const legacy={...save(start,later),codex:[{name:'苏媚儿',first:'山谷'}],discoveries:[]}
  const upgraded=ensureCodex(legacy)
  assert.deepEqual([...encounters(upgraded).keys()],['张仇','昙鸾菩萨','莲隐师太','天蝶','苏媚儿'])
  assert.deepEqual(upgraded.discoveries.map(e=>[e.realm,e.name]),[['灵界','井中月']])
  assert.equal(ensureCodex(upgraded),upgraded)
})

const spiritScene=(state={},data={})=>scene({世界定位:{当前界域:'灵界',当前场景:'潮汐皇城'},...state},data)

test('灵界人物姓名唯一，四陆、海域及水下城邦有独立小传，名册本身不触发相遇',()=>{
  assert.equal(new Set(profiles.map(p=>p.name)).size,profiles.length)
  assert.deepEqual(new Set(spiritRoster.map(p=>p.region)),new Set(['颛顼大陆','皦辟大陆','皞荼大陆','南皋大陆','钧天溟海域','沧渊鲛国']))
  for(const p of spiritRoster) {
    assert.ok(p.place && p.bio.length>=40,p.name)
    assert.equal(canonical(p.name),p.name)
  }
  const history=save(spiritScene({角色面板:[{姓名:'勿忘',好感度:90}]}))
  assert.equal(encounters({...history,codexRevision:8,codex:[{name:'勿忘',first:'旧记录'}],discoveries:[]}).size,0)
  assert.deepEqual(ensureCodex(history).discoveries,[])
})

test('灵界地图关联名字可从实际在场记录归档，异界、族名与仅有索引的名字除外',()=>{
  const names=new Set(Object.values(spiritPeople).flatMap(site=>Object.values(site).flat()))
  const chat=ensureCodex(save(spiritScene({在场人物:[...names].map(姓名=>({姓名}))})))
  const recorded=new Set([...encounters(chat).keys(),...chat.discoveries.map(e=>e.name)])
  assert.deepEqual(new Set([...names].filter(name=>!recorded.has(canonical(name)))),
    new Set(['顾清霜','白凤','雷震子']))
  for(const p of spiritRoster) assert.ok(recorded.has(p.name),p.name)
})

test('馋影和姜雪柔共用饕雪的图鉴、地点与相遇记录，旧档回退后仍能认出别名',()=>{
  const names=['饕雪','馋影','姜雪柔']
  for(const name of names) assert.equal(canonical(name),'饕雪')
  assert.deepEqual(spiritRoster.filter(p=>names.includes(p.name)).map(p=>p.name),['饕雪'])
  for(const site of ['万壑饕渊','归寂饕冢']) {
    assert.deepEqual(Object.values(spiritPeople[site]).flat().filter(n=>names.includes(n)),['饕雪'])
  }
  const first=spiritScene({在场人物:[{姓名:'馋影'}],角色面板:[{姓名:'馋影',好感度:88}]})
  const next=spiritScene({在场人物:[{姓名:'饕雪'}],角色面板:[{姓名:'姜雪柔',好感度:41}]})
  const old={...save(first,next),codexRevision:10,discoveries:[],codex:[
    {name:'馋影',first:'潮汐皇城',peak:88,floor:0},{name:'饕雪',first:'归寂饕冢',peak:41,floor:1},
  ]}
  const chat=ensureCodex(old)
  assert.deepEqual(chat.codex,[{name:'饕雪',first:'潮汐皇城',peak:88,floor:1}])
  assert.equal(encounters(chat).get('饕雪').record.姓名,'姜雪柔')
  assert.deepEqual(ensureCodex({...old,...save(scene()),codex:[{name:'馋影',first:'万壑饕渊'}]}).codex,
    [{name:'饕雪',first:'万壑饕渊'}])
  assert.equal(encounters(rewindCodex(chat,save(scene()))).get('饕雪').peak,undefined)
})

test('青鸾大长老陆飞鸿归入灵界男性，保留青鸾百花城的相遇记录',()=>{
  const name='陆飞鸿'
  const elder=spiritRoster.find(p=>p.name===name)
  assert.equal(elder?.sex,'男')
  assert.doesNotMatch(elder.bio,/她/)
  assert.ok(spiritPeople.青鸾百花城.人物志.includes(name))
  const old={...save(spiritScene()),codexRevision:10,codex:[{name,first:'青鸾百花城'}],discoveries:[]}
  assert.equal(encounters(old).get(name)?.first,'青鸾百花城')
})

test('西陵瑶纾只留在传说中，旧档的相遇记录也不会重开图鉴',()=>{
  const name='西陵瑶纾'
  assert.equal(profiles.some(p=>p.name===name),false)
  assert.equal(spiritPeople.斟鄩城.人物志.includes(name),false)
  const chat=ensureCodex(save(spiritScene({在场人物:[{姓名:name},{姓名:'轩辕梦凰'}]})))
  assert.deepEqual(chat.codex.map(e=>e.name),['轩辕梦凰'])
  const old={...chat,codex:[...chat.codex,{name,first:'斟鄩城'}]}
  assert.deepEqual([...encounters(old).keys()],['轩辕梦凰'])
})

test('惛飏圣祖归入南皋魇眒山，旧档按实际相遇补录，保留回退前已解锁的人物',()=>{
  const name='惛飏圣祖'
  const profile=spiritRoster.find(p=>p.name===name)
  assert.deepEqual([profile?.sex,profile?.region,profile?.place],['女','南皋大陆','魇眒山'])
  for(const alias of ['惛飏','新惛飏','新惛飏圣祖','幻梦圣祖','幻梦']) assert.equal(canonical(alias),name)
  const mountain={世界定位:{当前界域:'灵界',当前场景:'魇眒山'},角色面板:[{姓名:name,好感度:62}]}
  assert.equal(encounters(save(spiritScene(mountain))).has(name),false)
  const first=spiritScene({...mountain,在场人物:[{姓名:'新惛飏'}]})
  const later=spiritScene({角色面板:[{姓名:'惛飏',好感度:55}]},{在场人物:{幻梦圣祖:{}}})
  const old={...save(first,later,scene()),codexRevision:9,codex:[{name:'勿忘',first:'天剑山'}],discoveries:[]}
  const updated=ensureCodex(old)
  const seen=encounters(updated)
  assert.equal(seen.size,2)
  assert.equal(seen.get('勿忘').first,'天剑山')
  assert.equal(seen.get(name).first,'魇眒山')
  assert.equal(seen.get(name).peak,62)
  assert.equal(seen.get(name).record.姓名,'惛飏')
  assert.equal(ensureCodex(updated),updated)
})

test('灵界全部预置藏品能从无分类的持有物品逐件识别',()=>{
  const kinds=['灵药鉴赏','法器鉴赏','功法鉴赏']
  const expected=kinds.flatMap(kind=>collectionList([],'灵界',kind).map(({name})=>[kind,name]))
  const 持有物品=Object.fromEntries(expected.map(([,name])=>[name,{数量:1}]))
  const {discoveries}=ensureCodex(save(spiritScene({},{用户面板:{持有物品}})))
  assert.deepEqual(discoveries.map(e=>[e.kind,e.name]),expected)
})

test('灵界相遇按别名合并，跨界人物只记一次，回退保留小传，新存档隔离',()=>{
  const start=scene({在场人物:[{姓名:'柳飞絮'}]})
  const later=spiritScene({在场人物:['新柳飞絮','新勿忘','灵儿','霜相大巫妖','天玑子'].map(姓名=>({姓名})),
    角色面板:[{姓名:'沧瑶光',好感度:77},{姓名:'梦涵',好感度:100}]},{在场人物:{沧渊女皇:{}}})
  const old=ensureCodex({...save(start,later,scene()),codexRevision:8,codex:[],discoveries:[]})
  assert.ok(validCodex(old.codex,3))
  const seen=encounters(old)
  assert.deepEqual([...seen.keys()].sort(),['柳飞絮','勿忘','玄晦','天玑子','沧瑶光'].sort())
  assert.equal(seen.get('柳飞絮').first,'药谷')
  assert.equal(seen.get('沧瑶光').first,'潮汐皇城')
  assert.equal(seen.get('沧瑶光').peak,77)
  const rewound=encounters(rewindCodex(old,save(start)))
  assert.equal(rewound.size,seen.size)
  assert.equal(rewound.get('沧瑶光').peak,undefined)
  assert.equal(encounters(save(spiritScene())).size,0)
})

test('魔渊三道分身归入男性，旧灵兽面板补录与在场相遇共享同一份记录',()=>{
  const names=['魔渊分身血涡','魔渊分身黑伤','魔渊分身人屠']
  for(const name of names) assert.equal(spiritRoster.find(p=>p.name===name)?.sex,'男',name)
  const first=spiritScene({灵兽面板:names.map(名称=>({名称}))})
  const old=ensureCodex(save(first,scene()))
  const again=spiritScene({在场人物:names.map(姓名=>({姓名})),世界定位:{当前界域:'灵界',当前场景:'龙柱'}})
  const current=trackCodex({...old,variables:again})
  assert.deepEqual(current.codex,names.map(name=>({name,first:'潮汐皇城'})))
  assert.deepEqual([...encounters(save(again)).keys()],names)
  assert.ok(collectionList(current.discoveries,'灵界','灵兽').every(e=>!names.includes(e.name)))
})

test('灵界灵兽与化身分别收录，未开放界域不解锁',()=>{
  const cast={在场人物:[{姓名:'狴犴'},{姓名:'沧青神牛'}],灵兽面板:[{名称:'魔渊分身血涡'},{名称:'狴犴'}]}
  const chat=ensureCodex(save(spiritScene(cast)))
  assert.deepEqual([...encounters(chat).keys()],['魔渊分身血涡'])
  assert.deepEqual(chat.discoveries.map(e=>e.name).sort(),['狴犴','沧青神牛'].sort())
  const closed=ensureCodex(save(scene({...cast,世界定位:{当前界域:'冥界',当前场景:'山顶'},用户面板:{本命法宝:'井中月'}})))
  assert.deepEqual(closed.codex,[])
  assert.deepEqual(closed.discoveries,[])
})

const demonScene=(state={},data={})=>scene({世界定位:{当前界域:'魔界',当前场景:'夜碛城'},...state},data)

test('魔界人物覆盖两座圣城，封印于南皋的惛飏两卷共用，称号和异写可查',()=>{
  assert.equal(rosterForRealm('魔界'),demonRoster)
  const names=new Set(demonRoster.map(p=>p.name))
  assert.equal(names.size,14)
  assert.deepEqual(['男','女'].map(sex=>demonRoster.filter(p=>p.sex===sex).length),[5,9])
  assert.deepEqual(demonRoster.filter(p=>spiritRoster.includes(p)).map(p=>p.name),['惛飏圣祖'])
  for(const p of demonRoster) {
    assert.equal(canonical(p.name),p.name)
    assert.ok(p.region && p.place && p.bio.length>=40,p.name)
  }
  for(const site of Object.values(demonPeople)) for(const name of site.人物志) assert.ok(names.has(canonical(name)),name)
  for(const [alias,name] of Object.entries({...demonTitles,派蒙:'拜蒙',厉怒魔将:'阿莱克托','绯晏圣祖（萨洛美）':'绯晏圣祖'})) {
    assert.equal(canonical(alias),name)
    assert.ok(matchesProfile(name,alias))
  }
  assert.ok(matchesProfile('斯瑞格斯','陨星'))
  const chat=ensureCodex(save(demonScene({在场人物:[...names].map(姓名=>({姓名}))})))
  assert.deepEqual(new Set(encounters(chat).keys()),names)
  assert.deepEqual(chat.discoveries,[])
})

test('旧档在灵界入侵期间实际遇见古魔才开卷，回退保留收录，换档不继承',()=>{
  const first=spiritScene({在场人物:[{姓名:'烬夜圣祖·巴尔'},{姓名:'新惛飏'}],角色面板:[{姓名:'巴尔',好感度:95}]})
  const later=demonScene({角色面板:[{姓名:'烬夜圣祖',好感度:72},{姓名:'绯晏圣祖',好感度:100}]},
    {在场人物:{巴尔:{},幻梦圣祖:{},派蒙:{}},剧情总结:'陨星圣祖挥动蚀星魔眼巨剑，绯晏圣祖施展七重绯舞。'})
  const old={...save(first,later,scene()),codexRevision:11,codex:[{name:'斯瑞格斯',first:'旧缓存'}],discoveries:[]}
  const current=ensureCodex(old)
  const found=encounters(current)
  assert.deepEqual([...found.keys()],['烬夜圣祖','惛飏圣祖','拜蒙'])
  assert.equal(found.get('烬夜圣祖').first,'潮汐皇城')
  assert.equal(found.get('烬夜圣祖').peak,95)
  assert.equal(found.get('烬夜圣祖').record.好感度,72)
  assert.equal(found.get('拜蒙').first,'夜碛城')
  assert.deepEqual(current.discoveries,[])
  assert.equal(encounters(rewindCodex(current,save(scene()))).get('烬夜圣祖').peak,undefined)
  assert.equal(encounters(save(demonScene())).size,0)
})

test('各界功法鉴赏仅预置修行传承，剑意、阵法、秘技和法器招式均不占图鉴格',()=>{
  const names=realm=>collectionList([],realm,'功法鉴赏').map(e=>e.name)
  assert.deepEqual(names('魔界'),['归寂血律'])
  assert.deepEqual(names('仙界'),['灵缘太清真诀','冰心玄玉功','太上绝情剑道'])
  assert.equal(names('凡界').length,21)
  assert.equal(names('灵界').length,20)
  assert.ok(names('灵界').includes('太和天罡符箓'))
  for(const realm of ['凡界','灵界','魔界']) {
    for(const name of names(realm)) {
      assert.doesNotMatch(name,/剑意|伯阳丹鼎术|天星寻龙术|大阵|九转步|血月刈魂|幻梦造相/)
      assert.doesNotMatch(introduction({name,realm,kind:'功法鉴赏',detail:''}),/尚无详细记载/)
    }
  }
})

test('新功法按主辅修和明确物品类型收录，技能分类优先于面板投影和笼统的功法标签',()=>{
  const raw={用户面板:{持有物品:{
    玄灵诀:{类型:'功法'},冰魄篇:{分类:'心法'},火舞:{类型:'剑诀'},残页:{类型:'秘籍'},
    叠浪:{类型:'功法',子类:'战技'},流云步:{类型:'技能'},天剑道典:{分类:'神通'},逆乱斩诀:{类型:'功法'},
  },功法:{辅修功法:{焚天:{类型:'神通'},月华经:{境界:'初成'}}},神通:{天罡诀:{}},技艺:{练丹:{}}}}
  const player={主修功法:['《大罗天罡锻体诀》'],辅修功法:['焚天','月华经','破军剑意','太虚裂空刃'],
    神通:['天罡诀'],百艺技艺:['炼器'],背包:{红尘杂物:[{名称:'叠浪',类型:'功法'},{名称:'天剑道典'}]}}
  const chat=trackCodex(save(scene({用户面板:player},raw)))
  assert.deepEqual(chat.discoveries.map(e=>e.name),['玄灵诀','冰魄篇','大罗天罡锻体绝','月华经'])
  assert.deepEqual(chat.variables.state.用户面板.神通,['天罡诀'])
  assert.deepEqual(chat.variables.state.用户面板.百艺技艺,['炼器'])
})

test('旧档按楼层重判储物栏，撤回与再次载入均不恢复误收的技能',()=>{
  const entry=(name,source)=>({name,source,realm:'凡界',kind:'功法鉴赏',first:'旧地',grade:'',detail:''})
  const discoveries=[entry('拨云','神通'),entry('御火','百艺技艺'),entry('白虹','储物栏'),entry('残影','储物栏'),
    entry('明心见性诀','辅修功法'),entry('烬夜天罚 · 终焉落日','主修功法'),entry('天剑道典','储物栏'),entry('青元录','主修功法')]
  const got=scene({},{用户面板:{持有物品:{白虹:{类型:'功法'},残影:{类型:'术法'}}}})
  const chat=ensureCodex({...save(got,scene()),codexRevision:12,codex:[],discoveries})
  for(const result of [chat,trackCodex(chat),ensureCodex(rewindCodex(chat,save(scene())))]) {
    assert.deepEqual(result.discoveries.map(e=>e.name),['白虹','天剑道典','青元录'])
    assert.equal(result.discoveries[1].first,'旧地')
  }
})

test('魔界四类藏品默认锁定，魔兽可相遇，魔药、魔器和功法以实得为准',()=>{
  const 持有物品={},在场人物=[]
  for(const [kind,total] of Object.entries({灵兽:5,灵药鉴赏:4,法器鉴赏:8,功法鉴赏:1})) {
    const list=collectionList([],'魔界',kind)
    assert.equal(list.length,total)
    for(const {name,item} of list) {
      assert.equal(item,undefined)
      if(kind==='灵兽') 在场人物.push({姓名:name})
      else 持有物品[name]={数量:1}
    }
  }
  const chat=ensureCodex(save(demonScene({在场人物,灵兽面板:[{名称:'背生骨刺的百足魔蜈'}]},{用户面板:{持有物品}})))
  assert.ok(validDiscoveries(chat.discoveries))
  assert.equal(chat.discoveries.length,18)
  for(const entry of chat.discoveries) {
    assert.equal(entry.realm,'魔界')
    assert.ok(introduction(entry).length>=40,entry.name)
  }
  assert.equal(medicineType({name:'沙海魔虫内丹'}),'药草')
  assert.equal(medicineType({name:'墨兰清心茗'}),'丹药')
})

test('魔界藏品跨界携带或旧档补录不重复，新增魔器和魔功可按类型归档',()=>{
  const got=spiritScene({在场人物:[{姓名:'双翼太古独角驼兽'}],用户面板:{神通:['血月刈魂 · 无视护体']}},
    {用户面板:{持有物品:{血棘圣矛:{类型:'魔器'},异毒魔莲:{数量:0}}}})
  const later=demonScene({用户面板:{本命法宝:'血棘圣矛',神通:['血月刈魂']}},
    {用户面板:{持有物品:{新铠:{类型:'魔甲'},新法:{类型:'魔功'},新药:{类型:'魔丹'}}}})
  const old={name:'蚀星魔眼巨剑',realm:'灵界',kind:'法器鉴赏',first:'边关',source:'储物栏',grade:'',detail:''}
  const chat=ensureCodex({...save(got,later),codexRevision:11,codex:[],discoveries:[old]})
  const items=chat.discoveries
  assert.ok(items.every(e=>e.realm==='魔界'))
  assert.equal(items.length,6)
  assert.ok(!items.some(e=>e.name.includes('血月刈魂')))
  for(const name of ['太古独角驼兽','血棘圣矛']) assert.equal(items.find(e=>e.name===name).first,'潮汐皇城')
  assert.equal(items.find(e=>e.name===old.name).first,'边关')
  assert.equal(items.find(e=>e.name==='新铠').kind,'法器鉴赏')
  assert.equal(items.find(e=>e.name==='新法').kind,'功法鉴赏')
  assert.equal(items.find(e=>e.name==='新药').medicine,'丹药')
  assert.deepEqual(trackCodex(chat).discoveries,items)
})

test('灵界图鉴只解锁实际持有的藏品，丹方保留年份，同一种药材只记一页',()=>{
  const bag={丹药:[{名称:'化灵淬元丹'},{名称:'翠羽养颜露'}],材料:[{名称:'汐澜草（千年）'},{名称:'汐澜草(万年)'},{名称:'玉髓莲',数量:0}]}
  const {discoveries}=ensureCodex(save(spiritScene({用户面板:{背包:bag}},
    {用户面板:{持有物品:{仙游残卷:{数量:1},太阴潮汐真经:{数量:1}}}}),scene()))
  assert.ok(validDiscoveries(discoveries))
  assert.equal(discoveries.length,5)
  const lore=name=>introduction(discoveries.find(e=>e.name===name))
  assert.match(lore('化灵淬元丹'),/化灵露、玉髓莲、星纹芝、汐澜草\(千年\)/)
  assert.match(lore('汐澜草'),/化灵淬元丹/)
  assert.match(lore('仙游残卷'),/仙游宫/)
  assert.equal(medicineType({name:'翠羽养颜露'}),'丹药')
  assert.equal(collectionList(discoveries,'灵界','灵药鉴赏').find(e=>e.name==='玉髓莲').item,undefined)
  for(const kind of ['灵兽','法器鉴赏','功法鉴赏','灵药鉴赏']) {
    for(const {name,item} of collectionList([],'灵界',kind)) {
      assert.equal(item,undefined)
      assert.doesNotMatch(introduction({realm:'灵界',kind,name,detail:''}),/尚无详细记载|undefined/,name)
    }
  }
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

const immortalScene=(state={},data={})=>scene({世界定位:{当前界域:'仙界',当前场景:'老君山'},...state},data)
test('仙界名录分清玄枢与天枢，七子皆男，合称可检索但不批量解锁',()=>{
  const people=rosterForRealm('仙界')
  assert.equal(people.length,33)
  const seven=people.filter(p=>matchesProfile(p.name,'玉清七子'))
  assert.deepEqual(seven.map(p=>p.name),['玄枢真人','瑶光真人','开阳真人','玉衡真人','天权真人','天玑真人','天枢真人'])
  assert.ok(seven.every(p=>p.sex==='男' && p.bio.includes('北斗伏魔剑阵')))
  assert.equal(profiles.filter(p=>p.name==='李伯阳').length,1)
  assert.equal(canonical('玉清玄枢'),'玄枢真人')
  assert.equal(canonical('天枢道长'),'天枢真人')
  assert.equal(canonical('朱明曜君'),'羿灼华')
  assert.equal(canonical('太阴冥主'),'羿幽华')
  assert.equal(canonical('老君山掌教'),'李伯阳')
  assert.equal(canonical('万妖共主'),'邵神韵')
  const chat=save(immortalScene({在场人物:[{姓名:'玄枢真人'},{姓名:'玉清七子'},{姓名:'玄阳真人'}],角色面板:[{姓名:'天枢真人',好感度:85}]}),
    immortalScene({},{在场人物:{彤弓尊神:{},朱明曜君:{}}}))
  const result=ensureCodex({...chat,codexRevision:13,codex:[],discoveries:[]})
  assert.deepEqual([...encounters(result).keys()],['玄枢真人','李伯阳','羿灼华'])
  assert.equal(encounters(result).get('玄枢真人').first,'老君山')
  assert.equal(encounters(rewindCodex(result,save(scene()))).get('玄枢真人').first,'老君山')
})

test('仙界丹方保留药龄与数量，药材合并，仙兽、仙器和修行传承归入仙卷',()=>{
  const chat=ensureCodex(save(immortalScene({在场人物:[{姓名:'踏霞'}]},{
    用户面板:{持有物品:{'混沌青莲子(一枚)':{},'混沌青莲子（一瓣）':{},九转仙丹:{},化仙淬元丹:{},'《冰心玄玉功》':{},玉浮尘:{},问霜:{}}}
  })))
  const lookup=name=>chat.discoveries.find(i=>i.name===name)
  assert.equal(lookup('驺吾').kind,'灵兽')
  assert.equal(lookup('冰心玄玉功').kind,'功法鉴赏')
  assert.equal(lookup('玉拂尘').kind,'法器鉴赏')
  assert.equal(lookup('镇尘·忘霜').kind,'法器鉴赏')
  assert.match(introduction(lookup('化仙淬元丹')),/丹方 · 玄黄仙露、仙灵玉藕、星辰仙髓/)
  assert.match(introduction(lookup('混沌青莲子')),/可入药/)
  assert.equal(medicineType(lookup('九转仙丹')),'丹药')
  assert.equal(chat.discoveries.length,7)
  const list=collectionList(chat.discoveries,'仙界','灵药鉴赏')
  assert.equal(list.filter(e=>medicineType(e)==='丹药').length,24)
  assert.equal(list.filter(e=>e.name.startsWith('混沌青莲子')).length,1)
})

test('仙界增补可按名号和地点查人，元皇两卷小传各自独立，初遇沿用最早记录',()=>{
  const people=rosterForRealm('仙界')
  const emperor='宸昭元皇'
  assert.equal(spiritRoster.find(p=>p.name===emperor).place,'玄黄镇渊陵')
  assert.equal(people.find(p=>p.name===emperor).place,'人皇阁')
  assert.equal(profiles.filter(p=>p.name===emperor).length,1)
  for(const [alias,name,place] of [
    ['轩辕皇',emperor,'人皇阁'],['人皇后','月后','人皇阁'],['凛儿','轩辕凛','夏禾城'],
    ['千臂魔尊','幽魂魔尊','生死门'],['羿尊','大羿','落日山'],['披甲散发玄天影','真武残念','真武秘境'],
  ]) {
    assert.equal(canonical(alias),name)
    assert.ok(matchesProfile(name,place))
  }
  const ascended=immortalScene({世界定位:{当前界域:'仙界',当前场景:'人皇阁'},在场人物:[{姓名:'元皇'},{姓名:'月后娘娘'}]})
  const past=scene({世界定位:{当前界域:'灵界',当前场景:'玄黄镇渊陵'},在场人物:[{姓名:emperor}]})
  assert.equal(encounters(ensureCodex(save(past,ascended))).get(emperor).first,'玄黄镇渊陵')
  const indexed=ensureCodex({...save(ascended,immortalScene()),codexRevision:14,codex:[{name:'大羿',first:'落日山'}],discoveries:[]})
  assert.equal(encounters(indexed).get(emperor).first,'人皇阁')
  assert.equal(encounters(indexed).get('大羿').first,'落日山')
  assert.equal(encounters(indexed).get('月后').first,'人皇阁')
})

test('应龙以仙兽收录，两种名号与四件仙器不会重复解锁',()=>{
  const chat=ensureCodex(save(immortalScene({在场人物:[{姓名:'龙尊'},{姓名:'应龙神兽'}]},{
    用户面板:{持有物品:{射日神弓:{},盘龙雕纹射日神弓:{},龙吞口重刃:{},天珠:{},北宸玄甲:{}}}
  })))
  assert.deepEqual(chat.discoveries.filter(e=>e.kind==='灵兽').map(e=>e.name),['应龙'])
  assert.equal(encounters(chat).has('应龙'),false)
  assert.deepEqual(chat.discoveries.filter(e=>e.kind==='法器鉴赏').map(e=>e.name).sort(),['盘龙雕纹射日神弓','玄黑龙吞口重刃','天珠','北宸玄甲'].sort())
  assert.ok(chat.discoveries.every(e=>e.realm==='仙界' && introduction(e).length>20))
})
