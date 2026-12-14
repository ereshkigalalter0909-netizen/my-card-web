import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createServer} from 'vite'

test('UID 210 selects a single committed environment from narration and opening location',async t=>{
  const server=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null}})
  t.after(()=>server.close())
  const load=name=>server.ssrLoadModule('/src/'+name+'.ts')
  const {scenePatch,restoreScenes,validScene}=await load('environment')
  const {sceneFiles,sceneUrl,cachedSceneUrl}=await load('scene-files')
  const {cardBookId,card}=await load('card/state')
  const {createCardChat}=await load('sillytavern/chat')
  const {initializeScene,prepareChatPrompt}=await load('sillytavern/library')
  const entries=JSON.parse(readFileSync('src/card/world.json')).filter(e=>e.uid===210)
  const library={books:[{id:cardBookId,entries}],worldBook:true,activeLorebookIds:[cardBookId],
    presets:[{id:'test',settings:{}}],activePresetId:'test'}
  assert.equal(new Set(Object.values(sceneFiles)).size,12)
  for(const [scene,file] of Object.entries(sceneFiles)){
    assert.match(file,/^[a-z0-9]+\.(webp|png)$/)
    assert.equal(sceneUrl(scene),'https://files.catbox.moe/'+file)
    assert.equal(cachedSceneUrl(scene),'/scenes/catbox/'+file.split('.')[0]+'.webp')
  }
  for(const [i,story] of card.stories.entries()){
    const start=await initializeScene(createCardChat(i,'简单','测试'),library)
    const scene=start.variables.cardData.当前环境
    assert.ok(validScene(scene),story.title)
    if(story.title==='失忆村医')assert.equal(scene,'山村')
    assert.equal(start.messages[0].variablesAfter.cardData.当前环境,scene)
  }
  const chat=createCardChat(0,'简单','测试')
  const prompt=await prepareChatPrompt(chat,'去海上',library)
  for(const [text,expected] of [
    ['走出酒馆，进入山林。','山林'],['离开山林，进入酒馆。','酒馆'],
    ['酒馆的掌柜和小二送你出门，半日后终于进入山林。','山林'],
    ['你想起了古墓。此刻你仍在房间。','屋内'],
    ['你静静等候。','雪地'],['“明日去酒馆。”你想起了古墓。','雪地'],
    ['离开酒馆，来到山村。计划明日前往沙漠。','山村'],
    ['你走进酒馆，又从酒馆离开，最后抵达山林。','山林'],
    ['你未曾踏入洞窟。','雪地'],
  ]){
    const result=await prompt.complete({当前环境:'雪地'},text)
    assert.deepEqual(result.errors,[])
    assert.equal(result.patch.当前环境??'雪地',expected,text)
  }
  const invalid={当前环境:['屋内','山村'],stat_data:{当前环境:'雪地'},世界定位:{当前环境:'墓穴',时间:'夜'}}
  assert.deepEqual(scenePatch(invalid),{世界定位:{时间:'夜'}})
  assert.deepEqual(scenePatch({},['山村']),{})
  chat.variables.cardData=invalid
  assert.deepEqual(restoreScenes(chat).variables.cardData,{当前环境:'雪地',世界定位:{时间:'夜'}})
})
