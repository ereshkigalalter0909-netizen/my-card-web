import test, { after } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

const server = await createServer({configFile:false, server:{middlewareMode:true,hmr:false,watch:null}})
after(() => server.close())
const load = path => server.ssrLoadModule('/src/' + path + '.ts')
const { cardBookId } = await load('card/state')
const { createCardChat, branchChat, truncateChatAt, appendAssistantReply } = await load('sillytavern/chat')
const { prepareChatPrompt } = await load('sillytavern/library')
const { activeCompanions, toggleCompanion } = await load('sillytavern/companions')

const entries = [
  {uid:62,comment:'动态内容控制权',constant:true,content:'x'},
  {uid:27,comment:'区域加载',constant:true,content:'x'},
  {uid:129,comment:'杨婵',disable:true,content:'【调度】\n加载类型：角色\n角色名称：杨婵\n别名：婵儿\n所属界域：凡界\n关联地点：玄天观\n【/调度】\n<character_杨婵>yang-profile'},
  {uid:130,comment:'小舟',content:'【调度】\n加载类型：角色\n角色名称：小舟\n别名：舟儿\n所属界域：凡界\n关联地点：溪桥\n【/调度】\nboatman'},
  {uid:131,comment:'南疆-万蛊噬龙窟-月姬',disable:true,content:'moon-profile'},
  {uid:132,comment:'北原',disable:true,content:'forbidden-place'},
  {uid:133,comment:'换日教',disable:true,content:'forbidden-sect'},
  {uid:134,comment:'灵界-饕餮一脉-四部众与血膳司',disable:true,content:'馋影与饕雪的群像设定'},
]
const library = {books:[{id:cardBookId,entries}],activeLorebookIds:[cardBookId],presets:[{id:'test',settings:{}}],activePresetId:'test',worldBook:true}
const fresh = () => createCardChat(0,'困难','流云')
function turn(chat,patch) {
  const stats = chat.variables.stats
  return appendAssistantReply(chat,chat.messages.length,'<maintext>风轻轻吹过。</maintext><vars>'+JSON.stringify(patch)+'</vars>',{title:'听雨',action:3,dice:0,before:stats},stats)
}
const meet = () => turn(fresh(), {在场人物:{杨婵:{境界:'化神初期'},小舟:{},新月姬:{}}})
const ascend = chat => turn(chat,{
  世界定位:{当前界域:'灵界',当前区域:'无名谷',当前场景:'清池',区域人物:[]},
  在场人物:{杨婵:null,新月姬:null,小舟:null},
})
async function prompt(chat) {
  const result = await prepareChatPrompt(chat,'静坐',library)
  assert.deepEqual(result.scriptErrors,[])
  return result.messages.map(m => m.content).join('\n')
}

test('饕雪的旧随行与标记按别名合并，群像设定只加载一次，未命中时不追加提示', async () => {
  const before = ascend(fresh())
  assert.doesNotMatch(await prompt(before),/馋影即饕雪|馋影与饕雪的群像设定/)
  const chat = turn(before,{在场人物:{馋影:{},姜雪柔:{}}})
  chat.variables.companions = ['馋影','饕雪']
  chat.pinnedCharacters = ['馋影','饕雪']
  assert.deepEqual(activeCompanions(chat),['饕雪'])
  const text = await prompt(chat)
  for (const key of ['馋影即饕雪','馋影与饕雪的群像设定','【随行角色】饕雪。']) {
    assert.equal(text.split(key).length-1,1,key)
  }
  assert.deepEqual(toggleCompanion(chat,'姜雪柔').variables.companions,[])
})

test('随行由玩家设置，按存档和楼层隔离，前后分支可独立取消', () => {
  const before = fresh()
  assert.equal(toggleCompanion(before,'婵儿'),before)
  const met = meet()
  const marked = toggleCompanion(met,'婵儿')
  assert.deepEqual(marked.variables.companions,['杨婵'])
  const later = ascend(marked)
  assert.deepEqual(later.variables.state.在场人物,[])
  for (const chat of [met,fresh(),branchChat(later,0),truncateChatAt(later,0)]) {
    assert.deepEqual(chat.variables.companions ?? [],[])
  }
  const copy = branchChat(later,1)
  assert.deepEqual(copy.variables.companions,['杨婵'])
  assert.deepEqual(toggleCompanion(copy,'杨婵').variables.companions,[])
  assert.deepEqual(later.variables.companions,['杨婵'])
  const attempt = turn(later,{companions:['小舟'],随行角色:['小舟']})
  assert.deepEqual(attempt.variables.companions,['杨婵'])
  assert.equal(attempt.variables.cardData.随行角色,undefined)
})

test('跨界后每轮读取随行者，避免重复和反向加载原属地区', async () => {
  const marked = ['婵儿','小舟','新月姬'].reduce(toggleCompanion,meet())
  const later = ascend(marked)
  for (const chat of [later,turn(later,{}),{...later,pinnedCharacters:['杨婵'],memoryEnabled:false}]) {
    const text = await prompt(chat)
    for (const key of ['【随行角色】','yang-profile','boatman','moon-profile']) {
      assert.equal(text.split(key).length-1,1,key)
    }
    assert.doesNotMatch(text,/forbidden-sect|forbidden-place|【调度】/)
  }
  const removed = toggleCompanion(later,'杨婵')
  assert.doesNotMatch(await prompt(removed),/yang-profile/)
  assert.equal(toggleCompanion(removed,'杨婵'),removed)
})

test('太初争渡界仍限制入场，离开后恢复随行读取', async () => {
  const marked = ascend(toggleCompanion(meet(),'月姬'))
  const locked = turn(marked,{世界定位:{当前区域:'太初争渡界'}})
  assert.doesNotMatch(await prompt(locked),/【随行角色】|moon-profile/)
  assert.match(await prompt(ascend(locked)),/moon-profile/)
})

test('非随行、死亡角色和同名地区条目不因名单误载', async () => {
  const unmarked = ascend(meet())
  assert.doesNotMatch(await prompt(unmarked),/【随行角色】|yang-profile|boatman|moon-profile/)
  const deceased = turn(ascend(toggleCompanion(meet(),'婵儿')),{剧情标记:{杨婵_死亡:true}})
  assert.doesNotMatch(await prompt(deceased),/【随行角色】|yang-profile/)
  const unknown = toggleCompanion(turn(fresh(),{在场人物:{北原:{}}}),'北原')
  const text = await prompt(unknown)
  assert.match(text,/【随行角色】北原/)
  assert.doesNotMatch(text,/forbidden-place/)
})
