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
