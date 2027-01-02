import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'
import { ordinaryRaces, validIdentity, routes } from '../src/identity.ts'

const old = {name:'流云', gender:'女', age:20, appearance:'白衣', race:'妖族', guise:'妖族', route:routes[0], bonds:[]}
const breaker = {...old, route:routes[1], race:'域外天魔', guise:'神族', bonds:['月姬']}

test('域外天魔与自选关系仅限破局之人', () => {
  assert.equal(ordinaryRaces.length, 8)
  assert.ok(!ordinaryRaces.includes('域外天魔'))
  for (const race of ordinaryRaces) assert.ok(validIdentity({...old,race,guise:race}))
  assert.ok(validIdentity(breaker))
  for (const invalid of [{...old,race:'域外天魔',guise:'域外天魔'}, {...old,bonds:['月姬']},
    {...breaker,race:'人族'}, {...old,age:-2}, {...old,age:1.5}]) assert.ok(!validIdentity(invalid))
})

test('不同存档独立使用主控资料和大纲，并保留旧存档的世界书设置', async t => {
  const server = await createServer({configFile:false, server:{middlewareMode:true,hmr:false,watch:null}})
  t.after(() => server.close())
  const load = path => server.ssrLoadModule('/src/' + path + '.ts')
  const {cardBookId,card} = await load('card/state')
  const {createCardChat} = await load('sillytavern/chat')
  const {assembleChatPrompt} = await load('sillytavern/library')
  const entries = [
    {uid:128,comment:'{{user}}-老剧情大纲',content:'旧线',constant:true},
    {uid:2216,comment:'{{USER}}-新剧情大纲',content:'新线',disable:true},
  ]
  const library = {books:[{id:cardBookId,entries}],activeLorebookIds:[cardBookId],
    presets:[{id:'test',settings:{}}],activePresetId:'test',worldBook:true}
  for (const profile of [breaker,old]) {
    for (const index of card.stories.keys()) {
      const chat = createCardChat(index,'困难',profile.name,profile)
      for (const enabled of [true,false]) {
        const prompt = assembleChatPrompt(chat,'继续',library,enabled)
        assert.deepEqual(prompt.matchedEntries.map(m=>m.entry.uid),[1,profile===old?128:2216])
        assert.match(prompt.messages[0].content,/流云/)
        assert.equal(prompt.messages[0].content.includes('月姬'),profile===breaker)
        assert.equal(prompt.messages[0].role,'system')
      }
    }
  }
  const {freshBuild} = await load('creation')
  const {branchChat} = await load('sillytavern/chat')
  const {assemblePrompt} = await load('sillytavern/prompt-assembler')
  const profile = {...breaker,build:{...freshBuild(),grade:'十绝体',body:'玄霆紫霄体',talents:['心如止水','强运','巧手']}}
  const saved = JSON.parse(JSON.stringify(createCardChat(0,'简单',profile.name,profile)))
  assert.match(saved.openingRules,/雷灵根.*万雷不侵/)
  assert.match(saved.openingRules,/强运.*不会因此身亡/)
  const branch = branchChat(saved,0)
  assert.equal(branch.openingRules,saved.openingRules)
  branch.variables.cardData.MudShooter的小卖部.气运值 = 77
  const first = assembleChatPrompt(branch,'继续',library,false).messages[0]
  assert.equal(first.role,'system')
  for(const word of [saved.messages[0].parsed.title,'难度：简单','神族','白衣','月姬','心如止水','巧手','"气运":77','本轮常规修炼增量为0'])
    assert.ok(first.content.includes(word),word)
  const next = assembleChatPrompt({...saved,openingRules:undefined},'修炼一天',library,true)
  assert.ok(next.messages[0].content.includes(saved.openingRules))
  assert.match(next.messages[0].content,/本轮实际修炼1天/)
  assert.doesNotMatch(next.messages[0].content,/"气运":77/)
  assert.equal(next.messages.filter(m=>m.content.includes('本轮实际修炼')).length,1)
  const split = assemblePrompt({matches:next.matchedEntries, lorebooks:[], preset:{settings:{max_context:100}},
    budgetBookId:cardBookId,userName:profile.name,characterName:'苍玄界',userInput:'修炼一天',
    history:[{role:'assistant',content:'久远历史'.repeat(500)}],
    monitor:{smart:true,bookId:cardBookId,trimNoise:false,selections:[],deferred:[],auxiliaryHistory:2}})
  assert.deepEqual(split.messages[0],next.messages[0])
  assert.deepEqual(split.auxiliary[0],next.messages[0])
  const {createApiRouter} = await load('sillytavern/api-router')
  const endpoint = {baseUrl:'https://example.invalid/v1', apiKey:'', model:'story'}
  const sent = []
  const router = createApiRouter({...endpoint,secondary:{...endpoint,enabled:true,model:'vars'}},{
    auxiliary:split.auxiliary, wave:{reference:true, output:false},
    fetch:async (_, request) => {
      const body = JSON.parse(request.body)
      sent.push([body.model,body.messages[0]])
      const content = body.stream ? '<maintext>入定。</maintext>' : '<sum>入定</sum><vars>{}</vars>'
      return Response.json({choices:[{message:{content}}]})
    },
  })
  await router.generate(split.messages,new AbortController().signal)
  assert.deepEqual(sent,[['story',next.messages[0]],['vars',next.messages[0]]])
  const legacy = createCardChat(0,'困难','旧档')
  assert.deepEqual(assembleChatPrompt(legacy,'继续',library).matchedEntries.map(m=>m.entry.uid),[128])
  assert.equal(entries[1].disable,true)
})
