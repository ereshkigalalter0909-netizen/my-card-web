import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

test('剧情总结只供回顾，动态内容控制权仍读取点名、在场与区域人物并排除死亡角色', async t => {
  const server = await createServer({configFile:false, server:{middlewareMode:true,hmr:false,watch:null}})
  t.after(() => server.close())
  const load = path => server.ssrLoadModule('/src/' + path + '.ts')
  const {cardBookId} = await load('card/state')
  const {createCardChat} = await load('sillytavern/chat')
  const {prepareChatPrompt} = await load('sillytavern/library')
  const book = JSON.parse(readFileSync(new URL('../src/card/world.json', import.meta.url), 'utf8'))
  const entries = [
    book.find(e=>e.uid===62),
    {uid:10001,comment:'中州-天剑圣地-柳飞絮',disable:true,content:'测试专用人物档案'},
  ]
  const library = {books:[{id:cardBookId,entries}],activeLorebookIds:[cardBookId],
    presets:[{id:'test',settings:{}}],activePresetId:'test',worldBook:true}
  const chat = createCardChat(0,'困难','流云')
  const state = chat.variables.cardData
  state.在场人物 = {}
  state.世界定位.区域人物 = []
  state.剧情标记.剧情总结 = '柳飞絮（皓月首席）早已离开。'
  async function loaded(input = '我继续打坐。') {
    const result = await prepareChatPrompt(chat,input,library)
    assert.deepEqual(result.scriptErrors,[])
    return result.matchedEntries.find(m=>m.entry.uid===62).entry.content.includes('测试专用人物档案')
  }
  assert.equal(await loaded(),false)
  assert.equal(state.剧情标记.剧情总结,'柳飞絮（皓月首席）早已离开。')
  assert.equal(await loaded('我问起柳飞絮。'),true)
  state.世界定位.区域人物 = ['柳飞絮']
  assert.equal(await loaded(),true)
  state.世界定位.区域人物 = []
  state.在场人物 = {柳飞絮:{}}
  assert.equal(await loaded(),true)
  for (const flag of [true,'true']) {
    state.剧情标记.柳飞絮_死亡 = flag
    assert.equal(await loaded('我问起柳飞絮。'),false)
  }
})

test('红尘标记随档读取，复用动态角色加载，离场保留且不会重复或影响在场变量', async t => {
  const server = await createServer({configFile:false, server:{middlewareMode:true,hmr:false,watch:null}})
  t.after(() => server.close())
  const load = path => server.ssrLoadModule('/src/' + path + '.ts')
  const {cardBookId} = await load('card/state')
  const {createCardChat,branchChat,previewVariables} = await load('sillytavern/chat')
  const {prepareChatPrompt} = await load('sillytavern/library')
  const entries = [
    {uid:62,comment:'动态内容控制权',constant:true,content:
      '<%_ globalThis.__smartGetCharWi = name => getwi(null,"新线-"+name); _%>' +
      '<%_ if(getvar("stat_data.在场人物.月姬")) { _%><%- await globalThis.__smartGetCharWi("月姬") %><%_ } _%>'},
    {uid:2,comment:'新线-月姬',disable:true,content:'测试档案甲 {{user}}'},
    {uid:3,comment:'新线-柳飞絮',disable:true,content:'测试档案乙'},
  ]
  const library = {books:[{id:cardBookId,entries}],activeLorebookIds:[cardBookId],
    presets:[{id:'test',settings:{}}],activePresetId:'test',worldBook:true}
  const chat = createCardChat(0,'困难','流云')
  const nearby = createCardChat(0,'困难','云舟')
  nearby.variables = previewVariables(nearby,{世界定位:{区域人物:['月姬','柳飞絮']}})
  for (let turn = 0; turn < 10; turn++) {
    nearby.variables = previewVariables(nearby,{世界定位:{当前事件:'静坐' + turn}})
  }
  assert.deepEqual(nearby.variables.state.世界定位.区域人物.map(p=>p.姓名),['月姬','柳飞絮'])
  nearby.variables = previewVariables(nearby,{世界定位:{区域人物:['柳飞絮']}})
  assert.deepEqual(nearby.variables.state.世界定位.区域人物.map(p=>p.姓名),['柳飞絮'])
  chat.variables.cardData.在场人物 = {}
  chat.pinnedCharacters = ['月姬','柳飞絮']
  const before = structuredClone(chat.variables)
  async function read(slot,enabled=true) {
    const result = await prepareChatPrompt(slot,'静坐',library,enabled)
    assert.deepEqual(result.scriptErrors,[])
    return result.systemPrompt
  }
  for (const slot of [chat,branchChat(chat,0)]) {
    const prompt = await read(slot)
    assert.match(prompt,/测试档案甲 流云/)
    assert.match(prompt,/测试档案乙/)
    assert.match(prompt,/【红尘标记】/)
  }
  assert.deepEqual(chat.variables,before)
  assert.doesNotMatch(await read(chat,false),/测试档案/)
  chat.variables.cardData.在场人物 = {月姬:{}}
  assert.equal((await read(chat)).split('测试档案甲').length,2)
  chat.variables.cardData.在场人物 = {}
  chat.pinnedCharacters = []
  assert.doesNotMatch(await read(chat),/测试档案|【红尘标记】/)
  assert.doesNotMatch(await read(createCardChat(0,'困难','流云')),/测试档案|【红尘标记】/)
})
