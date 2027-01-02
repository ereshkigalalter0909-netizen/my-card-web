import {previewAtlas} from '../scripts/atlas-roster.ts'
import {mainAtlasNames,mortalPeople,spiritPeople} from '../src/atlas-people.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {atlasTiles, spiritPixels} from '../src/atlas-tiles.ts'
import {spiritLeads} from '../src/atlas-spirit-leads.ts'
import {places, spiritPlaces, spiritLandmarks, locate, atlasDetails, indexAtlas} from '../src/atlas.ts'
import entries from '../src/card/world.json' with {type:'json'}

const state = {
  世界定位:{当前界域:'凡界',当前大域:'南疆',当前区域:'十万大山',当前场景:'万蛊噬龙窟入口',区域人物:[]},
  用户面板:{所属势力:'无'},在场人物:[{姓名:'月姬'}],
  剧情标记:{天命主线:[],红尘支线:[{标题:'探查异动',提示:'前往酒泉城',状态:'进行中'}]}
}
const details=(name,flags={})=>atlasDetails(places.find(p=>p.name===name),state,flags)
test('atlas merges paired 新 names before ranking positions and counting portraits',()=>{
  const book=[{comment:'南疆-万蛊噬龙窟-新月姬'},{comment:'南疆-百毒城-月姬'}]
  const cave=places.find(p=>p.name==='万蛊噬龙窟')
  for(const names of [['月姬'],['新月姬'],['新月姬','月姬']]){
    const current={...state,在场人物:names.map(姓名=>({姓名}))}
    const index=previewAtlas(current,book,{})
    assert.deepEqual([...index.byPerson], [['月姬',[{place:cave,source:'在场'}]]])
    const info=atlasDetails(cave,current,{},index)
    assert.deepEqual(info.people,['月姬'])
    assert.equal(info.variants.get('月姬'),'新月姬')
  }
})
test('a save containing only 新月姬 still shows 月姬 without loading a worldbook',()=>{
  const current={...state,在场人物:[{姓名:'新月姬'}]}
  const cave=places.find(p=>p.name==='万蛊噬龙窟')
  const info=atlasDetails(cave,current,{})
  assert.deepEqual(info.people,['月姬'])
  assert.equal(info.associations.get('月姬').source,'在场')
})
test('atlas preserves unpaired 新 names, combines lore sites and respects death flags',()=>{
  const book=[{comment:'南疆-百毒城-新访客'},{comment:'南疆-十万大山-访客'},{comment:'南疆-百毒城-新雨'}]
  const {byPerson}=previewAtlas(state,book,{})
  assert.deepEqual(byPerson.get('访客').map(x=>x.place.name),['百毒城','十万大山'])
  assert.ok(byPerson.has('新雨') && !byPerson.has('雨') && !byPerson.has('新访客'))
  for(const flags of [{访客_死亡:true},{新访客_死亡:true}]) {
    const index=previewAtlas(state,book,flags)
    assert.ok(!index.byPerson.has('访客') && !index.byPerson.has('新访客'))
  }
})
test('branch paths never become atlas names or import other realms through same-name sites',()=>{
  const book=[{comment:'世界事件触发器',content:`
    var TOURNAMENT_CHAR_MAP = {
      '苏青檀': isNewOutline18 ? '南疆-药神谷-新苏青檀' : '南疆-药神谷-苏青檀',
      '罗元': isNewOutline18 ? '北原-神锻天宫-新罗元' : '北原-神锻天宫-罗元',
      '梦涵': '灵界-天剑圣地-新梦涵'
    };
  `},{comment:'灵界-玲珑绣阁-新云纤纤'},{comment:'仙界-药神谷-新远客'}]
  const {byPerson}=previewAtlas(state,book,{})
  assert.deepEqual([...byPerson.keys()],['月姬','罗元','梦涵'])
  assert.deepEqual(byPerson.get('罗元').map(x=>x.place.name),['中州论道台','神锻天宫'])
  assert.deepEqual(byPerson.get('梦涵').map(x=>x.place.name),['中州论道台'])
})
test('苏青檀 remains a legend, not a locatable mortal in either storyline',()=>{
  const current={...state,在场人物:[{姓名:'新苏青檀'}],世界定位:{...state.世界定位,
    区域人物:[{姓名:'苏青檀',当前位置:'药神谷'}]}}
  const book=[...entries,{comment:'南疆-药神谷-新苏青檀'}]
  for(const save of [state,current]){
    const index=previewAtlas(save,book,{})
    assert.ok(![...index.byPerson.keys()].some(name=>name.includes('苏青檀')))
    for(const site of ['药神谷','登仙台','中州论道台','万蛊噬龙窟','南疆']){
      const info=atlasDetails(places.find(p=>p.name===site),save,{},index)
      assert.ok(!info.people.some(name=>name.includes('苏青檀')),site)
    }
  }
})
test('map coordinates and unique keys',()=>{
  assert.equal(new Set(places.map(p=>p.name)).size,places.length)
  assert.ok(places.every(p=>p.x>0 && p.x<1672 && p.y>0 && p.y<941 && p.description))
})
test('old books and saves cannot restore the two immortal factions to the mortal atlas',()=>{
  const oldBook=[
    {comment:'区域加载',content:"var SPECIAL_TITLE_MAP = {'监天塔':'凡界-天启城','大爱盟':'天地一家大爱盟'};"},
    {comment:'动态内容控制权',content:`var CHAR_WI_MAP = {'星宿仙尊':'中州-天庭-星宿仙尊'};
      var zoneToChars = [{sect:'天庭福地',pattern:['中州','监天塔'],chars:['龙公']},
        {sect:'天地一家大爱盟',pattern:['大爱盟'],chars:['胡天语']}];`},
    {comment:'天地一家大爱盟',content:'古月阴荒，胡天语，吴子胥'},
    {comment:'南疆-古月阴荒',content:'古月阴荒'},
    {comment:'世界事件触发器',uid:18,content:'真传序列夺位战'},
  ]
  const legacy={...state,用户面板:{所属势力:'天庭'},剧情标记:{天命主线:[],红尘支线:[
    {标题:'旧盟邀约',提示:'前往中州神陆·天地一家大爱盟',状态:'进行中'},
    {标题:'传信',提示:'把天庭的消息送往西星山村',状态:'进行中'},
  ]},世界定位:{...state.世界定位,
    当前大域:'中州神陆',当前区域:'天庭福地',当前场景:'监天塔',当前事件:'天庭旧事',
    区域人物:[{姓名:'胡天语',当前位置:'中州·大爱盟'}]}}
  const index=previewAtlas(legacy,oldBook,{})
  for(const name of ['天庭','天庭福地','监天塔','大爱盟','天地一家大爱盟']) assert.ok(!index.landmarks.has(name),name)
  assert.equal(locate(legacy,index.landmarks),undefined)
  assert.deepEqual([...index.byPerson.keys()],['古月阴荒'])
  assert.equal(index.byPerson.get('古月阴荒')[0].place.name,'西星山村')
  assert.deepEqual(index.active,[])
  const central=places.find(p=>p.name==='中州神陆')
  assert.deepEqual(atlasDetails(central,legacy,{},index).tasks,[])
  const village=places.find(p=>p.name==='西星山村')
  assert.equal(atlasDetails(village,legacy,{},index).tasks[0][0],'传信')
  const local=previewAtlas({...state,世界定位:{...state.世界定位,区域人物:legacy.世界定位.区域人物}},oldBook,{})
  assert.ok(!local.byPerson.has('胡天语'))
  assert.equal(local.byPerson.get('月姬')[0].place.name,'万蛊噬龙窟')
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
  const index=indexAtlas(state,{})
  for(const [site,names] of [
    ['腾格里汗国',['托娅·阿勒坦','诺敏·阿勒坦','博萨月']],
    ['张家城',['张心慈','张夜麟','张百辟','素手医师']],
    ['药神谷',['张仇']],['阴罗宗',['将臣','旱魃']],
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
    for(const {place} of links) assert.ok(atlasDetails(place,state,{},index).people.includes(name),name)
  }
})
test('a current save outranks a title, aliases and event sites, with deaths respected',()=>{
  const current={...state,世界定位:{...state.世界定位,区域人物:[
    {姓名:'托娅',当前位置:'万蛊集市'}, {姓名:'月姬',当前位置:'酒泉城'},
    {姓名:'林微月',当前位置:'清和仙都'},
  ]}}
  const index=indexAtlas(current,{罗元_死亡:true})
  assert.deepEqual(index.byPerson.get('托娅·阿勒坦').map(x=>x.place.name),['百毒城'])
  assert.deepEqual(index.byPerson.get('月姬').map(x=>x.source),['在场'])
  assert.deepEqual(index.byPerson.get('林微月').map(x=>x.place.name),['清和仙都'])
  assert.equal(index.byPerson.has('罗元'),false)
})
test('offline edits to published mappings are read as data, including quoted JSON keys',()=>{
  const book=[
    {comment:'世界事件触发器',content:"var RECRUIT_MAP = {'青丘国':'访客'}; var ALL_REPS = ['访客'];"},
    {comment:'区域加载',content:'var SPECIAL_TITLE_MAP = {"小筑":"凡界-药神谷"};'},
    {comment:'动态内容控制权',content:'var zoneToChars = [{"pattern":["小筑"], "chars":["来客"]},{"pattern":["青丘国"],"chars":["灵客"],"lingOnly":true}]; throw Error("must never execute")'},
  ]
  const {byPerson}=previewAtlas(state,book,{})
  assert.deepEqual(byPerson.get('访客').map(a=>a.place.name),['青丘国','登仙台'])
  assert.equal(byPerson.get('来客')[0].place.name,'药神谷')
  assert.ok(!byPerson.has('灵客'))
})

test('the spirit chart has four distinct continents, one sea and a separate submerged chart',()=>{
  const domains=spiritPlaces.filter(p=>p.major)
  assert.deepEqual(domains.map(p=>p.name).sort(),['颛顼大陆','皦辟大陆','皞荼大陆','南皋大陆','钧天溟海域'].sort())
  assert.equal(new Set(spiritPlaces.map(p=>p.name)).size,spiritPlaces.length)
  for(const p of spiritPlaces){
    assert.ok(p.x>0 && p.x<1672 && p.y>0 && p.y<941 && p.description,p.name)
  }
  const under=spiritPlaces.filter(p=>p.layer==='水下')
  assert.equal(under.length,8)
  assert.equal(spiritLandmarks.get('千帆蜃市城').layer,'灵界')
  for(const [scene,site] of [['潮汐皇城上城','潮汐皇城·海上'],['潮汐皇城','潮汐皇城'],['怒涛蛟渊城军港','怒涛蛟渊城']]){
    const current={...state,世界定位:{...state.世界定位,当前界域:'灵界',当前大域:'钧天溟',当前区域:'沧渊鲛国',当前场景:scene}}
    assert.equal(locate(current,spiritLandmarks)?.name,site)
    assert.equal(locate(current),undefined)
  }
})
test('spirit people are discoverable from the surface without moving the player or conflating realms',()=>{
  const book=[{comment:'灵界-沧渊鲛国',content:'亢惊澜、沧清漪'}]
  const index=previewAtlas(state,book,{},true)
  assert.equal(index.byPerson.get('亢惊澜')[0].place.name,'怒涛蛟渊城')
  assert.equal(index.byPerson.get('沧清漪')[0].place.layer,'水下')
  const sea=atlasDetails(spiritLandmarks.get('钧天溟海域'),state,{},index)
  assert.ok(sea.people.includes('亢惊澜') && sea.people.includes('沧清漪'))
  assert.equal(index.byPerson.has('月姬'),false)
  assert.equal(locate(state)?.name,'万蛊噬龙窟')
  for(const realm of ['灵界','凡界']){
    const current={...state,世界定位:{...state.世界定位,当前界域:realm,当前场景:'神锻天宫'}}
    for(const spirit of [false,true]){
      const map=previewAtlas(current,book,{},spirit)
      const expected=realm===(spirit?'灵界':'凡界')
      assert.equal(locate(current,map.landmarks)?.layer,expected?realm:undefined)
      assert.equal(map.byPerson.get('月姬')?.[0].place.layer,expected?realm:undefined)
    }
  }
})
test('all spirit panorama tiles exist and only visible slices are requested at high zoom',()=>{
  const {w,h}=spiritPixels
  const tiles=atlasTiles(0,0,w,h,w,h,true)
  assert.equal(new Set(tiles.map(t=>t.src)).size,160)
  for(const {src} of tiles){
    assert.ok(src.startsWith('/ornaments/atlas-spirit/tiles/'))
    assert.ok(existsSync(new URL('../public'+src, import.meta.url)),src)
  }
  assert.deepEqual(atlasTiles(0,0,w,h,390,380,true),[tiles[0]])
})

test('spirit leads cover the named sites and the offline review checks individual passages',()=>{
  const sites=new Set(spiritLeads.flatMap(lead=>lead.sites))
  for(const site of sites) assert.ok(spiritPlaces.some(p=>p.name===site),site)
  for(const p of spiritPlaces.filter(p=>!p.major)) assert.ok(sites.has(p.name),p.name)
  const lead={uid:2203,content:'神农谷密使护送'}
  assert.deepEqual(previewAtlas(state,[{...lead,content:'神农谷'}],{},true).active,[])
  assert.deepEqual(previewAtlas(state,[{...lead,uid:99999}],{},true).active,[])
  const book=[lead]
  const index=previewAtlas(state,book,{},true)
  const q={标题:'神农谷密使护送',提示:'途中须小心',状态:'已完成'}
  const current={...state,剧情标记:{天命主线:[q],红尘支线:[]}}
  for(const site of ['神农谷','青鸾百花城','千羽坊市','皦辟大陆','南皋大陆']){
    const details=s=>atlasDetails(spiritLandmarks.get(site),s,{},index).tasks
    assert.equal(details(state)[0][1].status,'线索',site)
    assert.deepEqual(details(current),[[q.标题,{status:q.状态,hint:q.提示}]],site)
  }
})

test('map cards list local names and leads with no book or saved cast',()=>{
  const blank={...state,在场人物:[],剧情标记:{天命主线:[],红尘支线:[]}}
  const mortal=(site,flags={})=>atlasDetails(places.find(p=>p.name===site),blank,flags)
  const spirit=site=>atlasDetails(spiritLandmarks.get(site),blank,{})
  for(const site of ['碧血洞','十万大山']){
    assert.ok(mortal(site).people.includes('古月阴荒'))
    assert.ok(mortal(site).tasks.some(([title,t])=>title==='碧血洞' && t.status==='线索'))
    assert.ok(!mortal(site,{古月阴荒_死亡:true}).people.includes('古月阴荒'))
  }
  assert.ok(mortal('北海龙墓').people.includes('璃月'))
  assert.ok(!mortal('烂陀山').people.includes('昙鸾菩萨'))
  assert.deepEqual(mortal('白莲城').people,['低眉明王'])
  assert.deepEqual(mortal('素华剑宗').people,['裴清婉'])
  assert.ok(mortal('合欢宗').people.includes('苏媚儿'))
  assert.ok(spirit('涂山王庭').people.includes('涂山小九'))
  assert.ok(spirit('酆墟古醮台').people.includes('张绾灵'))
  assert.ok(mortal('玉清道宫').people.includes('张重阳'))
  assert.ok(!mortal('玉清道宫').people.includes('珏玉'))
  assert.ok(spirit('玉清道宫').people.includes('珏玉'))
  assert.ok(!spirit('玉清道宫').people.includes('张重阳'))
  for(const name of ['亢玄戈','亢惊澜','赤溟']) assert.ok(spirit('怒涛蛟渊城').people.includes(name))
  for(const name of ['刑骨','陆沉霜','玄晦','白挽月']) assert.ok(spirit('永霜死廷').people.includes(name))
})

test('saved and present extras stay off the map while a main character follows the save',()=>{
  const current={...state,在场人物:[{姓名:'客商'},{姓名:'莲达'},{姓名:'新月姬'}],
    世界定位:{...state.世界定位,当前场景:'白莲城',区域人物:[{姓名:'莲隐师太',当前位置:'白莲城'}]}}
  const index=indexAtlas(current,{})
  const card=atlasDetails(places.find(p=>p.name==='白莲城'),current,{},index)
  assert.deepEqual(card.people,['月姬','低眉明王'])
  for(const name of ['客商','莲达','莲隐师太']) assert.equal(index.byPerson.has(name),false)
  assert.equal(index.byPerson.get('月姬')[0].place.name,'白莲城')
})

test('a hidden contact still links a saved quest to its unique location',()=>{
  const quest={标题:'请教雷诀',提示:'寻找张天衢',状态:'进行中'}
  const current={...state,世界定位:{...state.世界定位,当前界域:'灵界'},剧情标记:{天命主线:[quest],红尘支线:[]}}
  const index=indexAtlas(current,{},true)
  const card=atlasDetails(spiritLandmarks.get('天师府'),current,{},index)
  assert.equal(index.byPerson.has('张天衢'),false)
  assert.ok(!card.people.includes('张天衢'))
  assert.ok(card.tasks.some(([title])=>title===quest.标题))
})

test('灵界寻人按馋影或姜雪柔都能找到饕雪，两个地点各保留一条',()=>{
  const index=indexAtlas({...state,在场人物:[]},{},true)
  for(const alias of ['馋影','姜雪柔']) {
    assert.equal(index.aliases.get(alias),'饕雪')
    assert.equal(index.byPerson.has(alias),false)
  }
  const sites=index.byPerson.get('饕雪').map(link=>link.place.name)
  for(const site of ['万壑饕渊','归寂饕冢']) assert.equal(sites.filter(name=>name===site).length,1)
})

test('云苕城直接列出蘅族三巨头，未遇见时也能在灵界寻人中定位',()=>{
  const current={...state,在场人物:[],世界定位:{...state.世界定位,当前界域:'灵界'}}
  const index=indexAtlas(current,{},true)
  const people=atlasDetails(spiritLandmarks.get('云苕城'),current,{},index).people
  const names=['墨幽乾','墨徒驷','墨余晖']
  assert.deepEqual(people,names)
  for(const name of names) assert.deepEqual(index.byPerson.get(name).map(link=>link.place.name),['云苕城'])
})

test('every curated association is unique and only main characters are searchable',()=>{
  const blank={...state,在场人物:[]}
  for(const [spirit,sites,people] of [[false,places,mortalPeople],[true,spiritPlaces,spiritPeople]]){
    const index=indexAtlas(blank,{},spirit)
    for(const [site,group] of Object.entries(people)){
      assert.ok(sites.some(p=>p.name===site),site)
      const names=Object.values(group).flat()
      assert.equal(new Set(names).size,names.length,site)
      for(const name of names) {
        assert.ok(index.taskContacts.get(name)?.some(l=>l.place.name===site),site+' '+name)
        assert.equal(index.byPerson.get(name)?.some(l=>l.place.name===site) ?? false,mainAtlasNames.has(name),site+' '+name)
      }
    }
  }
})

test('saved spirit tasks disambiguate realms, nested names and contacts',()=>{
  const hints=['去凡界神锻天宫','去灵界神锻天宫','寻访亢惊澜','请亢惊澜去神农谷','前往太古地渊','去潮汐皇城上城','探查九渊淬雷海坛']
  const current={...state,剧情标记:{天命主线:[],红尘支线:hints.map((提示,i)=>({标题:String(i),提示,状态:'进行中'}))}}
  const list=p=>atlasDetails(p,current,{}).tasks.filter(([,t])=>t.status==='进行中').map(([n])=>Number(n))
  const spirit=name=>list(spiritLandmarks.get(name))
  assert.deepEqual(list(places.find(p=>p.name==='神锻天宫')),[0])
  assert.deepEqual(spirit('神锻天宫'),[1])
  assert.deepEqual(spirit('怒涛蛟渊城'),[2,6])
  assert.deepEqual(spirit('神农谷'),[3])
  assert.deepEqual(spirit('冥翎渊'),[4])
  assert.deepEqual(spirit('地渊'),[])
  assert.deepEqual(spirit('潮汐皇城·海上'),[5])
  assert.deepEqual(spirit('潮汐皇城'),[])
})

test('compact dynamic and region tables distinguish aliases, shared cards and place names without executing templates',()=>{
  const current={...state,在场人物:[]}
  const book=[
    {comment:'区域加载',content:`const SPECIAL_TITLE_MAP = {
      '丹楼': '灵界_神农谷', '陆药师':'灵界_神农谷', '云璇':'灵界_南皋_焚天凰城'
    };`},
    {comment:'动态内容控制权',content:`
      throw new Error("The atlas must never evaluate a loader")
      var CHAR_SPECS = [
        ['云璇','灵界_南皋_焚天凰城',['云璇','古凰剑'],[]],
        ['陆药师','人物-陆药师',['陆药师'],[]],
        ['李师兄','灵界-神农谷-李师兄',isNewOutline ? ['玄火'] : ['霜月'],[]]
      ];
      var zoneToChars = [
        {p:['丹楼'],c:['沈离','陆药师'],s:'灵界_神农谷',l:1},
        {p:['神锻天宫'],c:['白恒'],s:'神锻天宫',l:1},
        {p:['神锻天宫'],c:['青游'],s:'地点-神锻天宫'}
      ];`},
  ]
  const before=structuredClone({current,book})
  const idx=previewAtlas(current,book,{},true)
  assert.deepEqual(idx.byPerson.get('云璇').map(x=>x.place.name),['焚天凰城'])
  for(const name of ['陆药师','沈离','李师兄']) assert.deepEqual(idx.byPerson.get(name).map(x=>x.place.name),['神农谷'])
  assert.equal(idx.landmarks.get('丹楼').name,'神农谷')
  for(const key of ['丹楼','古凰剑','玄火','霜月','青游']) assert.ok(!idx.byPerson.has(key))
  assert.ok(idx.byPerson.has('白恒'))
  const mortal=previewAtlas(current,book,{})
  assert.ok(mortal.byPerson.has('青游'))
  assert.ok(!mortal.byPerson.has('白恒'))
  assert.deepEqual({current,book},before)
})

test('location rosters read named roles, bracketed disciples and nested profiles, ignoring lore mentions and objects',()=>{
  const current={...state,在场人物:[]}
  const book=[{comment:'灵界_玉清道宫',content:`1_掌教真人 · 宋念卿:
    长老二_葛玄（百草丹老）:
    圣子: 永久废除
    居住者: 核心高层
    座下主要真传弟子:
      - 大弟子【凌风】、师弟师妹【吴梣】、【珏玉】（修为在【化神境】以上）
    法器: 紫霄剑
    经历: 昔年曾与林道长同行
    <% const fake = "test"
    姓名: 测试甲
    %>`},
    {comment:'灵界-皞荼大陆-天师府',content:`地字长老_张镇岳:
  职司: 掌管【伏魔井】看守与护山大阵。
天字长老_张平:
  人际: 常听人提起【伏魔井】。`},
    {comment:'南疆-张家',content:`关键人物:
  张心慈: 原张家大小姐
  张燕飞:
    法宝: 玉壶
山门: 过云关`},
    {comment:'西漠-白莲城',content:'- 主事者：莲达（筑基境），掌管坊市事务'},
  ]
  const idx=previewAtlas(current,book,{},true)
  assert.deepEqual(atlasDetails(spiritLandmarks.get('玉清道宫'),current,{},idx).people.sort(),['宋念卿','葛玄','凌风','吴梣','珏玉'].sort())
  assert.deepEqual(idx.byPerson.get('张镇岳').map(x=>x.place.name),['天师府','伏魔井'])
  assert.deepEqual(idx.byPerson.get('张平').map(x=>x.place.name),['天师府'])
  const mortal=previewAtlas(current,book,{})
  for(const n of ['张心慈','张燕飞']) assert.equal(mortal.byPerson.get(n)[0].place.name,'张家城')
  assert.equal(mortal.byPerson.get('莲达')[0].place.name,'白莲城')
  for(const n of ['法宝','玉壶','山门','宋念卿']) assert.ok(!mortal.byPerson.has(n))
})

test('independent and shared cards preserve distinct people, save priority, realms and undersea cities',()=>{
  const current={...state,在场人物:[],世界定位:{...state.世界定位,当前界域:'灵界',区域人物:[{姓名:'沈雨',当前位置:'灵界·太和山'}]}}
  const book=[
    {comment:'灵界-天师府-三杰',content:'张云:\n  身份与称谓: 长老\n张风（道人）:\n  身份: 弟子\n张雨:\n  身份: 弟子'},
    {comment:'灵界-人物-沈雨',content:'所属宗门: 灵界·扶摇仙宗'},
    {comment:'灵界-人物-新沈雨',content:'所属宗门: 扶摇仙宗'},
    {comment:'周访',content:'姓名: 周访\n常驻地: 灵界·神锻天宫'},
    {comment:'灵界-沧渊鲛国-海客',content:'所属势力: 沧渊鲛国\n所在城池: 天绡织梦城'},
    {comment:'灵界-沧渊鲛国-远客',content:'所属势力: 沧渊鲛国'},
  ]
  const idx=previewAtlas(current,book,{张雨_死亡:true},true)
  for(const n of ['张云','张风']) assert.equal(idx.byPerson.get(n)[0].place.name,'天师府')
  for(const n of ['三杰','张雨','新沈雨','远客']) assert.ok(!idx.byPerson.has(n))
  assert.deepEqual(idx.byPerson.get('沈雨').map(x=>[x.place.name,x.source]),[['太和山','存档']])
  assert.deepEqual(idx.byPerson.get('海客').map(x=>x.place.name),['天绡织梦城'])
  assert.equal(idx.byPerson.get('周访')[0].place.name,'神锻天宫')
  assert.ok(!previewAtlas(current,book,{}).byPerson.has('周访'))
})
