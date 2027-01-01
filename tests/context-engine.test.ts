import test, {after} from 'node:test'
import assert from 'node:assert/strict'
import {createServer} from 'vite'

const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}})
after(()=>server.close())
const load = (file:string)=>server.ssrLoadModule('/src/'+file+'.ts')
const {selectSceneContext} = await load('sillytavern/context-policy')
const {assemblePrompt} = await load('sillytavern/prompt-assembler')
const {contextCost} = await load('sillytavern/context-report')
const {prepareChatPrompt} = await load('sillytavern/library')
const {createCardChat} = await load('sillytavern/chat')
const {card,cardBookId,wavePresetId} = await load('card/state')

test('失忆村医新档中古月阴荒隐藏大罗金仙后期修为，旧版剧情与开局变量保持一致',async()=>{
  const index=card.stories.findIndex((s:{title:string})=>s.title==='失忆村医')
  const chat=createCardChat(index,'简单','听雪')
  const raw=chat.variables.cardData
  assert.equal(raw.角色面板.古月阴荒.境界,'筑基境中期(封印中)')
  assert.match(raw.在场人物.古月阴荒.威胁等级,/被绝对封印的大罗金仙后期九品蛊尊/)
  const original='实则为被腐朽天道种下封印的人仙境九品蛊尊。她顺势冲破人仙桎梏。'
  const entry={uid:262,comment:'古月阴荒剧情',constant:true,content:original}
  const library={books:[{id:cardBookId,entries:[entry]}],worldBook:true,activeLorebookIds:[cardBookId],
    activePresetId:'test',presets:[{id:'test',settings:{}}]}
  const prompt=async (c:typeof chat)=>JSON.stringify((await prepareChatPrompt(c,'道谢',library)).messages)
  const result=await prompt(chat)
  assert.match(result,/种下封印的大罗金仙后期九品蛊尊/)
  assert.doesNotMatch(result,/人仙境九品蛊尊|人仙桎梏/)
  assert.equal(entry.content,original)
  const prior=chat.messages[0].variablesAfter.state.在场人物.find((p:{姓名:string})=>p.姓名==='古月阴荒')
  prior.威胁等级=prior.威胁等级.replace('大罗金仙后期','人仙境')
  assert.ok((await prompt(chat)).includes(original))
  assert.ok((await prompt(createCardChat(0,'简单','听雪'))).includes(original))
})

function match(uid:number,comment:string,content:string,depth=0,bookId='b') {
  return {bookId,entry:{uid,comment,content},depth,score:100,matchedKeywords:[]}
}
const scene = {bookId:'b',data:{世界定位:{当前界域:'凡界'},在场人物:{月姬:{威胁等级:'低'}}},
  input:'和月姬聊聊',previous:'在原地休息',mode:''}

test('only defer known sections on rendered copies, preserving roles, direct hits and other books',()=>{
  const map = '世界地理总览:\n  凡界\n  灵界大陆板块总纲（中界·四陆拱一海）:\n    无任何陆地接壤。'
  const book = [match(8,'地图',map),match(8,'地图',map,0,'other'),match(62,'动态内容控制权','月姬完整设定'),
    match(204,'白鹿','鹿',1),match(204,'白鹿','鹿'),match(8,'地图','作者自定义'),match(2,'变量列表','自定义')]
  const rendered = [...book,match(8,'地图',map+'\n自定义追加')]
  const rows = selectSceneContext(rendered,scene)
  assert.equal(rows.length,2)
  assert.equal(rendered[0].entry.content,'世界地理总览:\n  凡界')
  assert.equal(rendered[3].entry.content,'')
  assert.match(rendered.at(-1)!.entry.content,/自定义追加/)
  assert.equal(book[0].entry.content,map)
  assert.equal(book[3].entry.content,'鹿')
  for (const i of [1,2,4,5,6]) assert.equal(rendered[i],book[i])
  for (const override of [{input:'告诉我仙界和白鹿的来历'},{data:{世界定位:{当前界域:'灵界'}}},
    {data:{...scene.data,用户面板:{修为境界:'合体初期'}}},{data:{}}]) {
    const fresh = [...book]
    selectSceneContext(fresh,{...scene,...override})
    assert.equal(fresh[0],book[0])
    if ('input' in override) assert.equal(fresh[3],book[3])
  }
})

test('keep headings with the right travel sections and restore rules for combat',()=>{
  const travel = match(67,'探索与赶路协议',['探索与赶路协议:\n  核心总纲: 保留',
    ...['一、出发\n  # ===\n  赶路与探索推进: A','二、购物\n  # ===\n  坊市与酒楼交互: B',
      '三、休整\n  # ===\n  休整与闭关保障: 新的因果与交互！'].map(s=>'  # ===\n  # '+s)].join('\n').replace('B\n  #','B#'))
  const book = [travel,match(85,'法宝','法宝等级体系:\n  第一阶_基础器物: 天道的法则封锁。')]
  const talk = [...book]
  selectSceneContext(talk,scene)
  assert.equal(talk[0].entry.content,'探索与赶路协议:\n  核心总纲: 保留\n  # ===\n  # 三、休整\n  # ===\n  休整与闭关保障: 新的因果与交互！')
  assert.equal(talk[1].entry.content,'法宝等级体系:')
  assert.deepEqual(selectSceneContext([...book],{...scene,mode:'adjudication 战斗'}),[])
  assert.deepEqual(selectSceneContext([...book],{...scene,previous:'有人偷袭'}),[])
})

test('report reconciles with actual assembled messages and split context retains rules, dice and current state',()=>{
  const options = {preset:{settings:{openai_max_context:4096,openai_max_tokens:300}},userInput:'问好',
    userName:'流云',characterName:'苍玄界',history:['前文','近况','回应'].map(content=>({role:'assistant',content})),
    lorebooks:[],matches:[match(130,'变量更新规则','RULES'),match(62,'动态内容控制权','PROFILE')],
    variables:{位置:'南疆'},budgetBookId:'b',countTokens:contextCost,memory:()=>'[记忆库]旧忆',diceReceipt:'回执',
    monitor:{smart:true,bookId:'b',trimNoise:true,selections:[{character:true,name:'月姬',reason:'在场',chars:7}],
      deferred:[{name:'灵界丹方',reason:'未触发',tokens:0},{name:'地图',reason:'凡界',tokens:12}],auxiliaryHistory:2}}
  const {contextReport:r,messages,auxiliary} = assemblePrompt(options)
  assert.equal(r.total,messages.reduce((n:number,m:object)=>n+contextCost(m),0))
  assert.equal(r.saved,12)
  assert.equal(r.historyCount,3)
  assert.ok(r.loaded.some((row:{category:string,name:string})=>row.category==='人物' && row.name==='月姬'))
  const main = JSON.stringify(messages)
  assert.match(main,/旧忆/)
  assert.match(main,/PROFILE/)
  assert.doesNotMatch(main,/未触发|contextReport/)
  const aux = JSON.stringify(auxiliary)
  assert.doesNotMatch(aux,/前文|旧忆|PROFILE/)
  for (const required of ['RULES','近况','回应','问好','回执','南疆']) assert.ok(aux.includes(required))
  const tiny = assemblePrompt({...options,preset:{settings:{openai_max_context:100,openai_max_tokens:99}}})
  assert.equal(tiny.contextReport.historyAvailable,0)
  assert.equal(tiny.contextReport.historyDropped,3)
  assert.match(JSON.stringify(tiny.messages),/PROFILE/)
})

test('live built-in preset defaults to scene filtering and can be disabled without rewriting the book',async()=>{
  const entries = [
    {uid:62,comment:'动态内容控制权',constant:true,content:'<% throw Error("legacy") %>'},
    {uid:27,comment:'区域加载',constant:true,content:'<% throw Error("legacy") %>'},
    {comment:'南疆-万蛊噬龙窟-月姬',disable:true,content:'PROFILE'},
    {uid:2,constant:true,comment:'变量列表',content:'---\n<status_current_variable>重复</status_current_variable>'},
  ]
  const copy = structuredClone(entries)
  const c = createCardChat(3,'困难','流云')
  for (const [id,setting,smart] of [[wavePresetId,undefined,true],[wavePresetId,false,false],['custom',undefined,false]]) {
    const library = {books:[{id:cardBookId,entries}],worldBook:true,activeLorebookIds:[cardBookId],
      activePresetId:id,presets:[{id,settings:{openai_max_context:30000,web_context_engine:setting}}]}
    const p = await prepareChatPrompt(c,'我和月姬聊聊',library,true,true)
    assert.deepEqual(p.scriptErrors,[])
    assert.equal(p.contextReport.smart,smart)
    assert.equal(JSON.stringify(p.messages).includes('重复</status_current_variable>'),!smart)
    assert.match(JSON.stringify(p.messages),/PROFILE/)
    assert.ok(p.roll)
    assert.equal(!!p.auxiliary,smart)
  }
  assert.deepEqual(entries,copy)
})
