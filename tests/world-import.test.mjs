import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'vite'

test('admin replacement compares by UID, preserves scripts, rejects broken books', async t => {
  const server = await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}})
  t.after(()=>server.close())
  const {readReplacement} = await server.ssrLoadModule('/src/world-import.ts')
  const original = {uid:27,comment:'区域加载',key:[],keysecondary:[],content:'原稿'}
  const current = [original,{...original,uid:30}]
  const replacement = {...original,content:"<%- await getwi(null,'城') %>",extensions:{custom:1}}
  const result = readReplacement('\uFEFF'+JSON.stringify({entries:{27:replacement,42:{content:'新增',key:'城，镇'}}}),current)
  assert.deepEqual(result.changed.map(e=>e.uid),[27])
  assert.deepEqual(result.removed.map(e=>e.uid),[30])
  assert.equal(result.added[0].uid,42)
  assert.deepEqual(result.added[0].key,['城','镇'])
  assert.equal(result.changed[0].content,replacement.content)
  assert.deepEqual(result.changed[0].extensions,replacement.extensions)
  assert.equal(original.content,'原稿')
  for (const input of ['{','{}','[]',JSON.stringify([original,original]),JSON.stringify([{uid:1,content:9}])]) {
    assert.throws(()=>readReplacement(input,current))
  }
})
