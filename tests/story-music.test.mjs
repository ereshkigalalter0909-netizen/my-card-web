import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { createServer } from 'vite'
import { playlists, storyMood } from '../src/storyMusic.ts'
import { playPlaylist } from '../src/storyPlayer.ts'

function scene(maintext, patch = {}) {
  return {
    variables: {
      state: { 世界定位: {} }, cardData: { 情感环境: '战斗酣畅', 光环状态: '忧郁进行曲' },
      chronicle: { attained: 12, current: { kind: 'star' } },
    },
    messages: [
      { variablesAfter: { chronicle: { attained: 12 } } },
      { parsed: { maintext, patch, title: '我要斗法', sum: '古魔入侵', thinking: '追杀', options: ['决战'] } },
    ],
  }
}

test('twelve story moods come from the committed scene, independent of ongoing world events', () => {
  for (const [expected, text] of Object.entries({
    清幽日常: '他端起茶杯。',
    仙境空灵: '你御剑掠过云海，山门遥遥在望。',
    市井繁华: '你离开山林，进入酒馆。',
    山野游历: '酒馆老板向你挥手。半日后终于到了山林。',
    神秘探索: '遗迹深处，一扇石门缓缓打开。',
    阴森诡谲: '墓穴深处阴风阵阵。',
    紧张悬疑: '二人在坊市对峙，剑拔弩张。',
    激烈战斗: '二人在坊市交手，剑气纵横。',
    史诗决战: '你迎战陨星圣祖，魔军攻城。',
    温柔旖旎: '两人在海上相拥，十指相扣。',
    悲伤离别: '她在山门前含泪诀别。',
    突破登仙: '洞府上空劫雷轰然落下。',
  })) {
    assert.ok(Array.isArray(playlists[expected]))
    assert.equal(storyMood(scene(text)), expected, text)
  }
  for (const kind of ['yin', 'breach', 'frost', 'star', 'crown']) assert.ok(Array.isArray(playlists[kind]))
  assert.equal(playPlaylist([], assert.fail), undefined)
})

test('跨界入侵 alone neither starts combat music nor upgrades an ordinary fight', () => {
  assert.equal(storyMood(scene('坊市里贴着关于跨界入侵的告示。')), '市井繁华')
  assert.equal(storyMood(scene('跨界入侵的消息传来，众人顿生戒备。')), '紧张悬疑')
  assert.equal(storyMood(scene('两人因跨界入侵一事在坊市交手。')), '激烈战斗')
  assert.equal(storyMood(scene('跨界入侵之际，两军在城外交锋。')), '史诗决战')
  assert.equal(storyMood(scene('古魔入侵，边城烽火四起。')), '史诗决战')
})

test('Vite resolves each story recording into its assigned playlist', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const { playlists: music } = await server.ssrLoadModule('/src/storyMusic.ts')
  for (const [mood, names] of Object.entries({
    清幽日常: ['变奏的梦想 - 江上清风游', '羽肿 - 为霜', '月下散落出世 - 明月·水之语'],
    市井繁华: ['Antti Martikainen - Xian'],
    山野游历: ['蓝云木 - 梦回长安', '凯枫 - 青山入画（古风纯音乐）'],
    神秘探索: ['littlealone100 - 尸姬之梦', 'littlealone100 - 古墓迷宫'],
    紧张悬疑: ['Really Slow Motion - The Gathering'],
    阴森诡谲: ['littlealone100 - 悚 (无琵琶版)', 'littlealone100 - 夜探'],
  })) {
    for (const name of names) {
      const matches = Object.keys(music).filter(key =>
        music[key].some(url => decodeURIComponent(url).endsWith('/' + name + '.mp3')))
      assert.deepEqual(matches, [mood], name)
    }
  }
})

test('ignore forecasts, dialogue, recollections, denials and expired combat cues', () => {
  for (const text of [
    '“明日有场决战。”你在酒馆坐下。',
    '你想起了当年的厮杀。酒馆里人声鼎沸。',
    '听说古魔入侵。你走进酒馆。',
    '你们并未交手。你走进酒馆。',
    '一番激战后，你收剑入鞘，回到酒馆。',
    '<wave_weather>决战</wave_weather>酒馆里人声鼎沸。',
  ]) assert.equal(storyMood(scene(text, { 情感环境: '战斗惨烈' })), '市井繁华', text)
  assert.equal(storyMood(scene('她的神情变了。', { 情感环境: '恐怖' })), '阴森诡谲')
  const c = scene('只听得一声轻响。')
  c.variables.state.世界定位.当前场景 = '仙山'
  assert.equal(storyMood(c), '仙境空灵')
  c.variables.chronicle.attained++
  assert.equal(storyMood(c), '突破登仙')
})

test('UID 60 keeps Re aura semantics, rewinding the chat restores the previous cue', async t => {
  const server = await createServer({ configFile: false, server: { middlewareMode: true, hmr: false, watch: null } })
  t.after(() => server.close())
  const load = name => server.ssrLoadModule('/src/' + name + '.ts')
  const { cardBookId } = await load('card/state')
  const { createCardChat, appendAssistantReply, truncateChatAt } = await load('sillytavern/chat')
  const { prepareChatPrompt } = await load('sillytavern/library')
  const entries = JSON.parse(readFileSync('src/card/world.json')).filter(e => e.uid === 60)
  const library = { books: [{ id: cardBookId, entries }], worldBook: true, activeLorebookIds: [cardBookId],
    presets: [{ id: 'test', settings: {} }], activePresetId: 'test' }
  let chat = createCardChat(0, '简单', '测试')
  const prompt = await prepareChatPrompt(chat, '我要去古墓', library)
  const data = { MudShooter的小卖部: { 系统名称: 'Re系统' } }
  for (const [text, aura, music] of [
    ['剑气纵横，双方厮杀，剑鸣。', '忧郁进行曲', '激烈战斗'],
    ['房中一片寂静。', '无', '清幽日常'],
  ]) {
    const { patch, errors } = await prompt.complete(data, text)
    assert.deepEqual(errors, [])
    Object.assign(data, patch)
    const before = chat.variables.stats
    chat = appendAssistantReply(chat, chat.messages.length, '<maintext>' + text + '</maintext><vars>' + JSON.stringify(patch) + '</vars>',
      { title: '去古墓', action: 1, dice: 0, before }, before)
    assert.equal(storyMood(chat), music)
    assert.equal(chat.variables.cardData.光环状态, aura)
  }
  assert.equal(storyMood(truncateChatAt(chat, 1)), '激烈战斗')
})

test('a blocked track resumes on interaction, skips broken links and never restarts after cleanup', async t => {
  const clips = [], states = []
  const doc = new EventTarget()
  class Clip {
    paused = true
    readyState = 4
    constructor() { clips.push(this) }
    play = async () => {
      if (!this.allowed) throw new DOMException('gesture required', 'NotAllowedError')
      this.paused = false
      this.onplaying()
    }
    pause() { this.paused = true }
    getAttribute() { return this.src }
    removeAttribute() { this.src = '' }
    load() {}
  }
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const browser = { document: doc, Audio: Clip, window: globalThis, requestAnimationFrame: () => 1, cancelAnimationFrame() {} }
  Object.assign(globalThis, browser)
  t.after(() => { for (const name of Object.keys(browser)) delete globalThis[name] })
  const random = t.mock.method(Math, 'random', () => 0)
  const start = () => playPlaylist(['one', 'two'], status => states.push(status))
  start()() // A war dispatch replaces the scene before its fade-in starts.
  const stop = start()
  t.mock.timers.tick(401)
  await Promise.resolve()
  assert.equal(clips.length, 1)
  assert.equal(clips[0].src, 'one')
  assert.equal(states.at(-1), '轻触页面播放')
  clips[0].allowed = true
  doc.dispatchEvent(new Event('pointerup'))
  assert.equal(states.at(-1), '播放中')
  doc.hidden = true
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.ok(clips[0].paused)
  doc.hidden = false
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(clips[0].paused, false)
  clips[0].onended()
  assert.notEqual(clips[1].src, clips[0].src)
  clips[1].onerror()
  assert.equal(clips[2].src, clips[0].src)
  stop()
  const before = states.length
  await Promise.resolve()
  clips[2].onended()
  doc.dispatchEvent(new Event('keydown'))
  assert.equal(states.length, before)
  assert.equal(clips.length, 3)
  assert.equal(clips[2].src, '')
  random.mock.mockImplementation(() => 0.99)
  const end = start()
  t.mock.timers.tick(401)
  assert.equal(clips[3].src, 'two')
  clips[3].onerror()
  clips[4].onerror()
  assert.equal(states.at(-1), '曲目不可用')
  end()
})
