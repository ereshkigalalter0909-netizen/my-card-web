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
  const legacy = createCardChat(0,'困难','旧档')
  assert.deepEqual(assembleChatPrompt(legacy,'继续',library).matchedEntries.map(m=>m.entry.uid),[128])
  assert.equal(entries[1].disable,true)
})
