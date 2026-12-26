import test, {after} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}})
after(()=>server.close())
const load = (file:string)=>server.ssrLoadModule('/src/sillytavern/'+file+'.ts')
const {scheduleBook} = await load('scheduler')
const {runScripts} = await load('tavern')
const {characterPrompt,characterMemories} = await load('character-memory')
const {aliases} = await load('character-aliases')

const entries = [
  {uid:62,comment:'动态内容控制权',constant:true,content:'<% throw Error("legacy") %>'},
  {uid:27,comment:'区域加载',constant:true,content:'<% throw Error("legacy") %>'},
  {comment:'南疆-万蛊噬龙窟-月姬',disable:true,content:'old-profile'},
  {comment:'南疆-万蛊噬龙窟-新月姬',disable:true,content:'new-profile'},
  {comment:'南疆-药神谷-苏青檀',disable:true,content:'su-profile'},
  {comment:'小舟',content:'【调度】\n加载类型：角色\n角色名称：小舟\n别名：舟儿\n所属界域：凡界\n关联地点：溪桥\n【/调度】\nboatman'},
  {comment:'溪桥',content:'【调度】\n加载类型：地点\n地点名称：溪桥\n所属界域：凡界\n【/调度】\nriver'},
  ...['凡','灵','仙'].map(r=>({comment:r+'界丹方',content:'    '+r+'元丹:\n      功效: ...'})),
  {comment:'蛊修名录',key:['系统商城','蛊虫'],content:'catalog'},
]
async function select(state:object, input='静坐', newer=false) {
  const extra = newer ? [{comment:'{{user}}-新剧情大纲',content:'new'}] : []
  const {book,schedule} = scheduleBook({entries:[...entries,...extra]},input,'','凡界','')
  const result = await runScripts({items:[{name:'人物',stage:'characters',source:''},{name:'区域',stage:'locations',source:''}],
    book:book.entries.map((e:{comment:string,content:string})=>[e.comment,e.content]),schedule,state,
    history:[{role:'user',content:input}],dice:{},after:false})
  assert.deepEqual(result.errors,[])
  return result
}

test('只有两个内置调度条目都启用时才接管，按大纲选择同一角色的单份设定',async()=>{
  assert.equal(scheduleBook({entries:entries.slice(1)},'','','凡界',''),undefined)
  const state = {在场人物:{月姬:{},新月姬:{}}}
  const old = await select(state)
  assert.equal(old.outputs[0],'old-profile')
  assert.equal(old.breakdown[0].reason,'在场人物')
  assert.equal((await select(state,'静坐',true)).outputs[0],'new-profile')
  assert.equal((await select({...state,剧情标记:{新月姬_死亡:true}},'月姬')).outputs[0],'')
  assert.equal((await select({...state,世界定位:{当前区域:'太初争渡界'}})).outputs[0],'')
})
test('总结、角色面板、完成任务、奖励与隐秘动机不触发读取，当前任务可以',async()=>{
  const state = {剧情标记:{剧情总结:'月姬在溪桥'},角色面板:{月姬:{羁绊记忆:['约在溪桥']}},
    在场人物:{路人:{隐藏动机:'找月姬去溪桥'}},
    MudShooter的小卖部:{主线任务:{旧事:{状态:'已完成',提示:'寻找月姬，去溪桥'},等待:{成功奖励:'月姬'}}}}
  assert.deepEqual((await select(state)).outputs,['',''])
  state.MudShooter的小卖部.主线任务.旧事.状态 = '进行中'
  const request = await select(state)
  assert.equal(request.outputs[0].includes('old-profile'),true)
  assert.equal(request.breakdown.find((r:{name:string})=>r.name==='月姬').reason,'当前任务')
  assert.equal(request.outputs[1],'river')
})
test('界域、地点和自定义别名生效，设定中不包含调度字段',async()=>{
  assert.deepEqual((await select({},'苏青檀和舟儿')).outputs,['boatman',''])
  assert.deepEqual((await select({世界定位:{当前场景:'溪桥'}})).outputs,['boatman','river'])
  assert.deepEqual((await select({世界定位:{当前界域:'灵界'}},'苏青檀和舟儿在溪桥')).outputs,['su-profile',''])
})
test('名录只在相关场景加载，丹方支持本界与跨界点名',()=>{
  const catalogs = (input:string,system='')=>scheduleBook({entries},input,'','凡界',system).book.entries
    .filter((e:{constant:boolean,comment:string})=>e.constant && /丹方|名录/.test(e.comment))
    .map((e:{comment:string})=>e.comment)
  assert.deepEqual(catalogs('系统商城'),[])
  assert.deepEqual(catalogs('我要炼丹'),['凡界丹方'])
  assert.deepEqual(catalogs('看看灵界丹方'),['灵界丹方'])
  assert.deepEqual(catalogs('找仙元丹'),['仙界丹方'])
  assert.deepEqual(catalogs('静坐','蛊修系统'),['蛊修名录'])
})
test('第 300 层重逢能回忆离别前的事，离场、撤回和关闭记忆均生效',()=>{
  const events:Record<number,string> = {8:'你冒险救下了月姬。',16:'月姬将自己的身世秘密告诉了玩家。',
    23:'月姬心中暗自约定，永不提起。',28:'月姬与我分别，相约日后再见。',180:'你救了月姬的师父。'}
  const messages = Array.from({length:300},(_,i)=>{
    const n = i+1
    const 在场人物 = n===300 ? [{姓名:'新月姬',对玩家态度:'信任'}] :
      n>=8 && n<28 ? [{姓名:'月姬',对玩家态度:'谨慎'}] : []
    return {parsed:{maintext:events[n] ?? '清风徐来。'},variablesAfter:{state:{在场人物,角色面板:[]}}}
  })
  const chat = {messages,variables:messages[299].variablesAfter}
  const active = new Set(['月姬'])
  const text = characterPrompt(chat,active,aliases,6000)
  assert.equal(characterMemories(chat).length,1)
  for (const floor of [8,16,28]) assert.ok(text.includes(events[floor]))
  assert.doesNotMatch(text,/暗自|师父|新月姬/)
  assert.ok(Buffer.byteLength(text)<=2700)
  assert.equal(characterPrompt(chat,new Set(),aliases,6000),'')
  assert.equal(characterPrompt({...chat,memoryEnabled:false},active,aliases,6000),'')
  assert.equal(characterPrompt({...chat,variables:messages[150].variablesAfter},active,aliases,6000),'')
  const rewind = {messages:messages.slice(0,10),variables:messages[9].variablesAfter}
  assert.doesNotMatch(characterPrompt(rewind,active,aliases,6000),/身世|再见|信任/)
})

const {characterPanels,hongchenPanels} = await load('character-panels')
function atYear(year:number, cast:object[], bonds:object[]=[], nearby:object[]=[]) {
  return {state:{世界定位:{时间:year+'年1月1日',当前界域:'凡界',区域人物:nearby},在场人物:cast,角色面板:bonds}}
}
function branch(...snapshots:ReturnType<typeof atYear>[]) {
  return {variables:snapshots.at(-1),messages:snapshots.map(variablesAfter=>({variablesAfter,parsed:{maintext:'传闻苏青檀下山。'}}))}
}
test('红尘只收本存档见过的主要女角色，离场保留，别名合并，预设和同域不算见过',()=>{
  const preset = [{姓名:'苏青檀',羁绊记忆:['家族世交'],关系阶段:'世交'}]
  const next = atYear(4501,[{姓名:'离恨',性别:'女'},{姓名:'路过的女修',性别:'女'},{姓名:'林清雪'}],preset,[{姓名:'柳飞絮'}])
  const save = {...branch(atYear(4500,[{姓名:'月姬'}]),atYear(4500,[{姓名:'新月姬'}]),next),pinnedCharacters:['离恨','苏青檀']}
  assert.deepEqual(hongchenPanels(save).map((p:{name:string,present:boolean})=>[p.name,p.present]),[['林清雪',true],['月姬',false]])
  const panels = characterPanels(save)
  assert.equal(panels.get('离恨').level,'金丹后期')
  assert.equal(panels.get('林清雪').age,16)
  assert.equal(panels.get('月姬').floor,2)
  assert.equal(panels.has('苏青檀'),false)
  assert.deepEqual(hongchenPanels(branch(atYear(4500,[],preset))),[])
})
test('个人面板按年表推进，旧值不重置，实录校正，死亡停止，回档不串线',()=>{
  const cast = {姓名:'月姬',境界:'筑基初期',年龄:22,服装:'红裙',想法:'准备离开'}
  const first = atYear(4500,[cast])
  const away = atYear(4510,[])
  const stale = atYear(4600,[{...cast,服装:'白衣',想法:'无'}])
  const actual = atYear(4601,[{姓名:'新月姬',境界:'元婴初期',年龄:'131岁',当前状态:'已陨落'}])
  const panel = (...snapshots:ReturnType<typeof atYear>[])=>characterPanels(branch(first,...snapshots)).get('月姬')
  const early = panel(away)
  assert.equal(early.age,32)
  assert.ok(early.progress>0 && early.progress<100)
  const later = panel(away,stale)
  assert.equal(later.age,122)
  assert.match(later.level,/^金丹/)
  assert.equal(later.projected,true)
  assert.equal(later.outfit,'白衣')
  assert.equal(later.thought,'准备离开')
  assert.equal(later.changes.length,3)
  const dead = panel(away,stale,actual,atYear(4900,[]))
  assert.equal(dead.age,131)
  assert.equal(dead.level,'元婴初期')
  assert.equal(dead.dead,true)
  assert.deepEqual(panel(away),early)
  assert.equal(early.outfit,'红裙')
})
test('内置卡姓名键、羁绊和时钟可共用，年表信息仅随已加载的在场人物召回',()=>{
  const first = {...atYear(4500,[{姓名:'月姬'}]),chronicle:{day:4500*365},cardData:{在场人物:{月姬:{年龄:22,想法:'秘密',隐藏动机:'隐情'}},角色面板:{月姬:{服装:'绯衣',境界:'金丹中期'}}}}
  const later = {...first,chronicle:{day:4503*365}}
  const save = branch(first,later)
  const p = characterPanels(save).get('月姬')
  assert.equal(p.age,25)
  assert.equal(p.outfit,'绯衣')
  assert.equal(p.thought,'秘密')
  const prompt = characterPrompt(save,new Set(['月姬']),aliases,2700)
  assert.match(prompt,/25岁，金丹中期，绯衣/)
  assert.doesNotMatch(prompt,/秘密|隐情/)
  assert.equal(characterPrompt(save,new Set(['离恨']),aliases,2700),'')
  const away = branch(first,later,atYear(4505,[]))
  assert.equal(characterPrompt(away,new Set(['月姬']),aliases,2700),'')
})
test('骨龄与实岁下限随时间推进，明确年龄覆盖下限',()=>{
  const a=atYear(4500,[{姓名:'涂山小九'},{姓名:'叶白魁'}])
  const m=characterPanels(branch(a,atYear(4520,[])))
  assert.equal(m.get('涂山小九').ageLabel,'330 岁')
  assert.equal(m.get('叶白魁').ageLabel,'至少 340 岁')
  assert.equal(characterPanels(branch(a,atYear(4520,[{姓名:'叶白魁',年龄:345}]))).get('叶白魁').ageLabel,'345 岁')
})
