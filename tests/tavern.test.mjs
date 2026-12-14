import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

test('built-in templates and completed events share game state without host access', async t => {
  const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}})
  t.after(() => server.close())
  const load = path => server.ssrLoadModule('/src/' + path + '.ts')
  const { prepareChatPrompt } = await load('sillytavern/library')
  const { createCardChat } = await load('sillytavern/chat')
  const { cardBookId } = await load('card/state')
  const chat = createCardChat(0,'简单','测试')
  const original = structuredClone(chat.variables.cardData)
  const entries = [
    {comment:'区域',constant:true,content:"<%_ setvar('stat_data.标志', 42) _%><%- await getwi(null,'地图') %>"},
    {comment:'地图',disable:true,content:"地名<%- getvar('stat_data.标志') %>，<%- getChatMessages('-1')[0].message %>"},
    {comment:'隔离',constant:true,content:"宿主<%- [typeof fetch,typeof process,typeof document,typeof localStorage].join('/') %>"},
    {comment:'失败',constant:true,content:"<% setvar('stat_data.标志',0);throw Error('回滚') %>"},
    {comment:'事件',constant:true,content:"// ==UserScript==\neventOn(tavern_events.CHAT_COMPLETED,()=>setTimeout(()=>updateVariablesWith(v=>{v.环境=getChatMessages('-1')[0].message;return v}),220))"},
  ]
  const library = {worldBook:true,activeLorebookIds:[cardBookId],books:[{id:cardBookId,entries}],
    activePresetId:'test',presets:[{id:'test',settings:{}}]}
  const prepared = await prepareChatPrompt(chat,'探路',library)
  assert.deepEqual(prepared.scriptPatch,{标志:42})
  assert.match(prepared.scriptErrors[0],/回滚/)
  assert.match(prepared.systemPrompt,/地名42，探路/)
  assert.match(prepared.systemPrompt,/宿主undefined\/undefined\/undefined\/undefined/)
  assert.doesNotMatch(prepared.systemPrompt,/==UserScript==|<%/)
  const after = await prepared.complete({...original,...prepared.scriptPatch},'山林')
  assert.deepEqual(after.patch,{环境:'山林'})
  assert.deepEqual(chat.variables.cardData,original)
  const disabled = await prepareChatPrompt(chat,'探路',library,false)
  assert.deepEqual(disabled.scriptPatch,{})
  assert.deepEqual((await disabled.complete(original,'山林')).patch,{})
})
