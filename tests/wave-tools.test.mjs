import { after, test } from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import settings from '../src/card/preset.json' with { type:'json' }

const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},appType:'custom'})
after(()=>server.close())
const { createApiRouter } = await server.ssrLoadModule('/src/sillytavern/api-router.ts')
const { assemblePrompt, resolveOrder } = await server.ssrLoadModule('/src/sillytavern/prompt-assembler.ts')
const { chooseWaveOption, waveNarrative } = await server.ssrLoadModule('/src/sillytavern/wave-narrative.ts')
const { waveBody, wavePassages } = await server.ssrLoadModule('/src/sillytavern/wave-body.ts')
const { waveRequest, waveOptions } = await server.ssrLoadModule('/src/sillytavern/wave-tools.ts')
const { waveStyles, selectWaveStyle, customStyleId, customStyleText, setCustomStyleText } = await server.ssrLoadModule('/src/sillytavern/wave-style.ts')
const { importPreset, exportPreset } = await server.ssrLoadModule('/src/sillytavern/importer.ts')
const enabledStyles = s => waveStyles(s).filter(style => style.enabled).map(style => style.id)
function stylePrompt(s) {
  const assembled = assemblePrompt({ preset:{settings:s}, userName:'玩家', characterName:'仙人',
    lorebooks:[], history:[], userInput:'听雨' })
  return waveRequest(assembled.messages, waveOptions(s)).messages.map(m => m.content).join('\n')
}
test('Wave style selection edits only the active prompt order and sends just the chosen style', () => {
  assert.equal(waveStyles(settings).length, 18)
  assert.deepEqual(enabledStyles(settings), ['wave-style-light-novel'])
  const xianxia = selectWaveStyle(selectWaveStyle(settings, 'wave-style-stream-of-consciousness'), 'wave-style-xianxia')
  assert.deepEqual(enabledStyles(xianxia), ['wave-style-xianxia'])
  assert.deepEqual(enabledStyles(settings), ['wave-style-light-novel'])
  const text = stylePrompt(xianxia)
  assert.match(text, /当前文风：仙侠网文/)
  assert.doesNotMatch(text, /当前文风：(日系轻小说|意识流)/)
  assert.deepEqual(enabledStyles(selectWaveStyle(xianxia, '')), [])
  assert.equal(selectWaveStyle(xianxia, 'unknown'), xianxia)
  assert.deepEqual(waveStyles({prompts:[{identifier:'main'}]}), [])
  const rows = [{identifier:'wave-style-test',enabled:false},{identifier:'main',enabled:true}]
  const grouped = {prompts:rows,prompt_order:[{character_id:100001,order:structuredClone(rows)},{character_id:2,order:rows}]}
  const selected = selectWaveStyle(grouped, 'wave-style-test')
  assert.deepEqual(enabledStyles(selected), ['wave-style-test'])
  assert.deepEqual(selected.prompt_order[1], grouped.prompt_order[1])
  assert.deepEqual(selected.prompt_order[0].order[1], rows[1])
})
test('Custom prose survives a preset round trip, stays literal and is omitted while inactive', () => {
  const prose = '少写判断，多写神态。\n以细雨收尾。$& :: {{user}}'
  const literal = prose.replace('{{user}}','｛｛user｝｝')
  assert.equal(customStyleText(settings), '')
  const edited = setCustomStyleText(selectWaveStyle(settings,customStyleId),prose)
  const saved = importPreset(exportPreset({name:'浪潮',settings:edited})).settings
  assert.equal(customStyleText(saved),literal)
  assert.equal(stylePrompt(saved).split(literal).length,2)
  const other = selectWaveStyle(saved,'wave-style-wuxia')
  assert.equal(customStyleText(other),literal)
  assert.doesNotMatch(stylePrompt(other),/以细雨收尾/)
  assert.equal(customStyleText(settings), '')
})
test('NewYear narrative choices reach the actual Wave payload and survive export', () => {
  const updated = structuredClone(settings)
  const order = resolveOrder(updated)
  for (const option of ['fortune-favored','pace-fast','ending-earned-question','plot-revolution',
    'person-character-third','mind-folded','dialogue-less','speech-on','restate-off','length-dynamic-less']) {
    chooseWaveOption(order, 'wave-' + option, true)
  }
  chooseWaveOption(order, 'wave-paragraph-length', false)
  const imported = importPreset(exportPreset({ name:'新年', settings:updated })).settings
  const body = stylePrompt(imported)
  for (const phrase of ['当前局势：护送火种','当前推进速度：疾步向前','当前收尾：有事才问','<plot_revolution>',
    '非User角色的第三人称视角','<wave_mind>', '当前对话档位：对话·少','当前台词权限：抢话','当前承接方式：不转述','当前篇幅：动态字数·少']) {
    assert.ok(body.includes(phrase),phrase)
  }
  assert.doesNotMatch(body,/当前局势：街巷见证|当前推进速度：随步而行|每段约100字|当前心声模式：黑箱|本轮正文目标：1200/)
  assert.doesNotMatch(stylePrompt(settings),/<plot_revolution>/)
  assert.equal(waveNarrative(order, new Map(updated.prompts.map(p=>[p.identifier,p]))).groups.length,9)
})
test('consciousness overrides incompatible options only while active', () => {
  const edited = structuredClone(settings)
  for(const option of ['person-second','dialogue-only','mind-inline']) chooseWaveOption(resolveOrder(edited),'wave-'+option,true)
  const stream = selectWaveStyle(edited,'wave-style-stream-of-consciousness')
  const body = stylePrompt(stream)
  assert.match(body,/以“我”称呼User/)
  assert.match(body,/当前心声模式：黑箱/)
  assert.match(body,/当前对话档位：对话·正常/)
  assert.doesNotMatch(body,/当前对话档位：全是对话/)
  const restored = stylePrompt(selectWaveStyle(stream,'wave-style-xianxia'))
  assert.match(restored,/以“你”称呼User/)
  assert.match(restored,/当前心声模式：内心话/)
  assert.match(restored,/当前对话档位：全是对话/)
})
test('1228 to NewYear retains custom prose even while inactive, without copying old rules',async()=>{
  const { upgradeWave } = await server.ssrLoadModule('/src/sillytavern/library.ts')
  assert.equal(settings.name,'我即浪潮-0101-NewYear')
  const old = setCustomStyleText(selectWaveStyle(settings,'wave-style-adaptive'),'灯下听雨。')
  old.prompts.find(p=>p.identifier==='wave-style-sensual').content='old rule'
  chooseWaveOption(resolveOrder(old),'wave-intimacy-gentle',false)
  const next = upgradeWave({settings}, {id:'wave-1228-sexuelle',settings:old}).settings
  assert.deepEqual(enabledStyles(next),['wave-style-adaptive'])
  assert.equal(customStyleText(next),'灯下听雨。')
  assert.equal(resolveOrder(next).find(r=>r.identifier==='wave-intimacy-gentle').enabled,false)
  assert.notEqual(next.prompts.find(p=>p.identifier==='wave-style-sensual').content,'old rule')
})
test('folded thoughts stay beside the speaker during streaming and in saved text',()=>{
  const raw='她回头。\n<wave_mind>\n**清雪** 是谁？\n</wave_mind>\n风停了。'
  assert.deepEqual(wavePassages(waveBody(raw).story),[
    {mind:false,text:'她回头。'},{mind:true,text:'**清雪** 是谁？'},{mind:false,text:'风停了。'},
  ])
  assert.equal(wavePassages(waveBody(raw.split('mind>')[0]+'mind>未完</wav',true).story).at(-1).text,'未完')
})
test('built-in Wave preset assembles with the card and migrates personalized settings',async()=>{
  const { testWave } = await server.ssrLoadModule('/tests/wave.browser.ts')
  testWave()
})
const { messages } = assemblePrompt({preset:{settings},userName:'玩家',characterName:'仙人',lorebooks:[],
  history:[{role:'assistant',content:'白鹤归山'}],userInput:'听雨'})
const wave=waveOptions(settings)
const endpoint={model:'test',apiKey:'',baseUrl:'https://test.invalid/v1'}
const signal=new AbortController().signal
const story='<content>风起。</content><option>登山</option><vars>{"灵力":3}</vars>'
const text=content=>Response.json({choices:[{message:{content},finish_reason:'stop'}]})
const tool=(name,args='{}')=>Response.json({choices:[{message:{tool_calls:[{id:'r1',type:'function',function:{name,arguments:args}}]},finish_reason:'tool_calls'}]})
function mock(responses,options=wave,split=false) {
  const sent=[]
  const router=createApiRouter({...endpoint,secondary:{...endpoint,enabled:split}},{
    wave:options,fetch:async(_,init)=>{sent.push(JSON.parse(init.body));return responses.shift()},
  })
  return {sent,run:()=>router.generate(messages,signal)}
}

test('wave moves exactly the marked section and keeps player input and web state',async()=>{
  const {sent,run}=mock([text(story)])
  assert.equal((await run()).maintext,'风起。')
  const [payload]=sent
  assert.equal(payload.tools[0].function.name,'wave_context_reference')
  const moved=JSON.parse(payload.tools[0].function.description.split('\n').at(-1))
  assert.ok(moved.some(m=>m.content==='白鹤归山'))
  assert.ok(!payload.messages.some(m=>m.content.includes('WAVE_CONTEXT')||m.content==='白鹤归山'))
  assert.ok(payload.messages.some(m=>m.content==='听雨'))
  assert.ok(payload.messages.some(m=>m.content.startsWith('[当前变量状态]')))
  assert.equal(payload.tool_choice,'auto')
  assert.equal(waveOptions({function_calling:true}),undefined)
  assert.equal(waveRequest(messages,{reference:false,output:false}).messages,messages)
  const duplicate=[...messages,messages.find(m=>m.content.includes('WAVE_CONTEXT_BEGIN'))]
  assert.equal(waveRequest(duplicate,wave).messages,duplicate)
})

test('a reference call receives one correlated read-only answer',async()=>{
  const {sent,run}=mock([tool('wave_context_reference'),text(story)])
  const resultStory=await run()
  assert.deepEqual(resultStory.patch,{灵力:3})
  assert.match(resultStory.waveInfo,/已回传/)
  assert.equal(sent.length,2)
  assert.equal(sent[1].tools,undefined)
  const result=sent[1].messages.at(-1)
  assert.equal(result.tool_call_id,sent[1].messages.at(-2).tool_calls[0].id)
  assert.match(result.content,/白鹤归山/)
  assert.equal(result.role,'tool')
})

for(const names of [['actual_content',''],['response_','body'],['response_body','response_body']]){
test('SSE tool fragments decode once before parsing the final story '+names.join('/'),async()=>{
  const encoded=JSON.stringify({content:story})
  const rows=[encoded.slice(0,11),encoded.slice(11)].map((args,i)=>({
    delta:{tool_calls:[{index:0,function:{name:names[i],arguments:args}}]},
    finish_reason:i?'tool_calls':null,
  }))
  const response=new Response(rows.map(c=>'data: '+JSON.stringify({choices:[c]})+'\n\n').join('')+'data: [DONE]\n\n',
    {headers:{'Content-Type':'text/event-stream'}})
  const {sent,run}=mock([response],{reference:true,output:true})
  const result=await run()
  assert.equal(sent[0].tool_choice.function.name,'actual_content')
  assert.deepEqual(result.options,['登山'])
  assert.equal(result.raw,story)
  assert.match(result.waveInfo,/正文工具已返回/)
})
}

test('both output tool names accept complete JSON without changing the requested tool',async()=>{
  for(const name of ['actual_content','response_body']){
    for(const args of [JSON.stringify({content:story}),{content:story}]){
      const {sent,run}=mock([tool(name,args)],{reference:false,output:true})
      const result=await run()
      assert.equal(sent.length,1)
      assert.equal(sent[0].tool_choice.function.name,'actual_content')
      assert.equal(result.maintext,'风起。')
      assert.deepEqual(result.patch,{灵力:3})
      assert.match(result.waveInfo,/正文工具已返回/)
    }
  }
})

test('only enabled exact output names and valid content are accepted',async()=>{
  for(const [name,output,content] of [['response_body_summary',true,story],['response_body',false,story],
    ['actual_content',false,story],['response_body',true,42]]){
    const {sent,run}=mock([tool(name,JSON.stringify({content}))],{reference:true,output})
    await assert.rejects(run(),/未知或无效/)
    assert.equal(sent.length,1)
  }
})

test('explicit tool rejection retries original messages once, never on auth or unrelated failures',async()=>{
  const {sent,run}=mock([new Response('unsupported tools',{status:400}),text(story)])
  assert.match((await run()).warnings.join(''),/重试/)
  assert.equal(sent[1].tools,undefined)
  assert.deepEqual(sent[1].messages,messages)
  for(const error of [new Response('tools',{status:401}),new Response('context too long',{status:400}),tool('unknown')]){
    const bad=mock([error])
    await assert.rejects(bad.run())
    assert.equal(bad.sent.length,1)
  }
})

test('metadata remains independent of story tool packaging',async()=>{
  const {sent,run}=mock([text('<content>风起。</content>'),text('<sum>已出发</sum><vars>{"灵力":3}</vars>')],wave,true)
  assert.equal((await run()).sum,'已出发')
  assert.equal(sent.length,2)
  assert.equal(sent[1].tools,undefined)
  assert.ok(sent[1].messages.some(m=>m.content==='白鹤归山'))
})
