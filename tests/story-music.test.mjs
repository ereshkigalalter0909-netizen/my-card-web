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

test('story moods come from the committed scene, independent of ongoing world events', () => {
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
    悲壮之战: '这场决战，你赢了，却也输了。',
    温柔旖旎: '两人在海上相拥，十指相扣。',
    悲伤: '她在山门前黯然落泪。',
    离别重逢: '她在山门前含泪诀别。',
  })) {
    assert.ok(Array.isArray(playlists[expected]))
    assert.equal(storyMood(scene(text)), expected, text)
  }
  for (const kind of ['yin', 'breach', 'frost', 'star', 'crown']) assert.ok(Array.isArray(playlists[kind]))
  assert.equal(playPlaylist([], assert.fail), undefined)
})

test('sect life uses the daily playlist while travel and battles keep their cues', () => {
  for (const text of [
    '你在宗门内向执事交了任务。',
    '你穿过山门，沿着石阶拾级而上。',
    '你御剑返回宗门。',
    '你御剑掠过云海，随后落在宗门内。',
  ]) {
    assert.equal(storyMood(scene(text)), '清幽日常', text)
  }
  const quiet = scene('晨钟响了三声。')
  quiet.variables.cardData.当前环境 = '宗门'
  assert.equal(storyMood(quiet), '清幽日常')
  quiet.variables.state.世界定位 = { 场景类型: '宗门', 当前场景: '仙山' }
  assert.equal(storyMood(quiet), '清幽日常')
  assert.equal(storyMood(scene('你离开山门，御剑穿过云海。')), '仙境空灵')
  assert.equal(storyMood(scene('宗门大战爆发。')), '史诗决战')
})

test('breakthroughs and rank changes leave music selection to the scene', () => {
  assert.equal(Object.hasOwn(playlists, '突破登仙'), false)
  for (const [text, mood] of [
    ['你在宗门内结成金丹。', '清幽日常'],
    ['洞府上空劫雷轰然落下。', '神秘探索'],
    ['渡劫过后，她与师父含泪诀别。', '离别重逢'],
    ['你在交手中突破境界。', '激烈战斗'],
    ['你飞升上界，置身云海。', '仙境空灵'],
  ]) {
    const chat = scene(text)
    assert.equal(storyMood(chat), mood, text)
    chat.variables.chronicle.attained++
    assert.equal(storyMood(chat), mood, text)
  }
})

test('sadness alone does not imply a lasting farewell', () => {
  assert.notEqual(playlists.悲伤, playlists.离别重逢)
  for (const text of [
    '落选后，他心里有些失落。',
    '她流露出失落的神情。',
    '她一阵心酸，哽咽着说不出话。',
    '她悲痛欲绝，泣不成声。',
    '他含泪告诉她，这只是暂别。',
    '这不是永别，她却依然有些惆怅。',
    '她很悲伤，却还没到生离死别的地步。',
  ]) assert.equal(storyMood(scene(text)), '悲伤', text)
  assert.equal(storyMood(scene('她沉默了许久。', { 情感环境: '悲伤' })), '悲伤')
})

test('meaningful farewells and reunions share a playlist and take priority over tears', () => {
  for (const text of [
    '两人在渡口含泪作别。',
    '离别之际，他将玉佩交到她手里。',
    '师徒二人就此离别。',
    '两人含泪分别。',
    '两人依依不舍地道别。',
    '她与师父道别，此去再无相见之日。',
    '师父陨落，她悲痛欲绝。',
    '此后两人天人永隔。',
    '他在她怀中咽下了最后一口气。',
    '故人重逢，你们在茶楼相视而笑。',
    '久别重逢，两人在茶楼喜极而泣，泪水满面。',
    '一别三百年，两人终于再次相见，含泪相拥。',
    '阔别多年，师徒终于重聚。',
    '多年后，他们在山门前再度相逢。',
    '她等待了三百年终于与师父重逢。',
  ]) assert.equal(storyMood(scene(text, { 情感环境: '悲伤' })), '离别重逢', text)
})

test('routine encounters, departures and remembered or hoped-for reunions stay with the scene', () => {
  for (const text of [
    '你告别摊主，继续逛坊市。',
    '两人在坊市分别买了一枚玉佩。',
    '你在坊市又遇见了昨天的摊主。',
    '你与摊主在茶楼再次相逢。',
    '你们约定日后重逢。你走进酒馆。',
    '她想起当年与师父重逢的情景。你们走进酒馆。',
    '两人并未重逢。你走进酒馆。',
    '“终有一天会重逢。”你走进酒馆。',
    '这并非一场诀别，你们在茶楼坐下。',
    '她想起当年师父陨落的情景。你们走进酒馆。',
    '“这会是永别吗？”他在茶楼坐下。',
  ]) assert.equal(storyMood(scene(text)), '市井繁华', text)
  assert.equal(storyMood(scene('金榜题名，他在茶楼喜极而泣，泪水满面。', { 情感环境: '悲伤' })), '市井繁华')
  assert.equal(storyMood(scene('你踏入失落的遗迹。')), '神秘探索')
  assert.equal(storyMood(scene('双方激战，一名修士陨落。')), '激烈战斗')
})

test('a hollow victory or a painful fight against a loved one overrides the scale of battle', () => {
  for (const text of [
    '你赢了，却也输了。',
    '这一战虽胜犹败。',
    '魔军攻城，守军付出惨重代价，换来一场惨胜。',
    '城守住了，却没能守住她。',
    '战斗结束，你赢了这一战。师妹却再也回不来了。',
    '你赢了这一战，却没有半分胜利的喜悦。',
    '城守住了。可她再也没有回来。',
    '两军交锋，最终你赢了这场战斗，也失去了挚爱。',
    '决战落幕，你守住了北境，却未能救下自己的师父。',
    '你与昔日的挚友兵戎相见。',
    '她含泪挥剑斩向自己的师父。',
  ]) assert.equal(storyMood(scene(text, { 情感环境: '悲伤' })), '悲壮之战', text)
})

test('sacrificial last stands take priority before the result of the battle is known', () => {
  for (const text of [
    '他舍身赴死，独自迎战魔军。',
    '古魔入侵，她燃尽了最后的寿元，挡住魔军。',
    '你燃烧自己的神魂。\n剑气纵横，迎向陨星圣祖。',
    '他燃烧自己，斩出最后一剑。',
    '她燃尽了自己，化作最后一剑。',
    '师兄为掩护众人撤退，独自留下断后。',
    '她自爆元婴，替同门挡下了这一击。',
    '他以命为祭，杀入敌阵。',
    '她燃尽最后一滴精血，独自冲向敌军。',
    '他以燃烧寿命为代价，挥剑挡住兽潮。',
  ]) assert.equal(storyMood(scene(text)), '悲壮之战', text)
  assert.equal(storyMood(scene('他燃烧寿元，拼尽全力。', { 情感环境: '战斗惨烈' })), '悲壮之战')
  assert.equal(storyMood(scene('他明知必死，仍独自断后。')), '悲壮之战')
  assert.equal(storyMood(scene('他燃烧寿元，斩出最后一剑。')), '悲壮之战')
})

test('bloodshed, ordinary spell costs and off-scene sacrifices do not imply tragedy', () => {
  for (const text of [
    '两人交锋，他身受重伤，鲜血淋漓。',
    '他燃烧全身灵力，挥剑斩向对手。',
    '他燃烧自己的灵力，挥剑斩向对手。',
    '他挥剑斩出一道真火，燃尽了对手的神魂。',
    '昔日师兄为救他舍身赴死。今日双方激战。',
    '师兄与他并肩迎战，亲手斩杀了敌将。',
    '他并未燃烧寿元。双方激战。',
    '“我要舍身赴死！”他拔剑迎战。',
    '他想起当年师兄舍命断后的情形。双方继续交手。',
    '他没有选择自爆元婴，而是退开。双方继续交手。',
    '双方正在交锋，倘若他燃尽寿元，或能得胜。双方继续交手。',
  ]) assert.equal(storyMood(scene(text, { 情感环境: '战斗惨烈' })), '激烈战斗', text)
  assert.equal(storyMood(scene('魔军攻城，敌将战死，守军大获全胜。')), '史诗决战')
  assert.equal(storyMood(scene('两军交战，敌方只剩一人，守军决战获胜。')), '史诗决战')
  assert.equal(storyMood(scene('你燃烧百年寿元，终于突破境界。')), '清幽日常')
  assert.equal(storyMood(scene('他在酒馆下棋，一局惨胜。')), '市井繁华')
  assert.equal(storyMood(scene('他燃尽寿元，挡下魔军。战后你回到酒馆。')), '市井繁华')
})

test('跨界入侵 alone neither starts combat music nor upgrades an ordinary fight', () => {
  assert.equal(storyMood(scene('坊市里贴着关于跨界入侵的告示。')), '市井繁华')
  assert.equal(storyMood(scene('跨界入侵的消息传来，众人顿生戒备。')), '紧张悬疑')
  assert.equal(storyMood(scene('两人因跨界入侵一事在坊市交手。')), '激烈战斗')
  assert.equal(storyMood(scene('跨界入侵之际，两军在城外交锋。')), '史诗决战')
  assert.equal(storyMood(scene('古魔入侵，边城烽火四起。')), '史诗决战')
})

test('only a bound Sorrowful Night system replaces active fights and sparring with its song', () => {
  function cue(text, system = 'Resident Evil −Sorrowful Night', patch = {}) {
    const chat = scene(text, patch)
    chat.variables.state.MudShooter的小卖部 = { 已激活系统: system }
    return storyMood(chat)
  }
  for (const text of [
    '你与敌人展开生死搏杀。',
    '你与师兄在宗门切磋过招。',
    '战斗开始，巨兽朝你扑来。',
    '你拔出安魂，朝扑来的妖兽扣动扳机。',
    '魔军攻城，你迎战陨星圣祖。',
    '你燃尽寿元，挥剑斩向敌军。',
    '你与魔尊在雪山之巅决战。',
  ]) assert.equal(cue(text), 'RE专属战斗', text)
  for (const name of ['Resident Evil - Sorrowful Night系统', 'RE系统', '生化危机系统']) {
    assert.equal(cue('双方交手。', name), 'RE专属战斗', name)
  }
  for (const name of ['无', '天命主角系统', 'Re:Zero系统']) {
    assert.equal(cue('你迎战持有Resident Evil系统的敌人。', name), '激烈战斗', name)
  }
  assert.equal(cue('你挡住他的攻势。', undefined, { 情感环境: '战斗酣畅' }), 'RE专属战斗')
  for (const text of [
    '你在酒馆里听到《Una Mattina (DJ版)》的旋律。',
    '师兄邀你切磋。你在酒馆喝茶。',
    '你在酒馆旁观两人切磋。',
    '你在酒馆开火做饭。',
    '你回想起当年的搏杀。你走进酒馆。',
    '“来过招吧！”你在酒馆坐下。',
    '你与师兄交锋。切磋结束，你们走进酒馆。',
    '你开枪反杀。战斗结束，你走进酒馆。',
  ]) assert.equal(cue(text), '市井繁华', text)
  assert.equal(cue('切磋过后，二人相拥。', undefined, { 情感环境: '战斗惨烈' }), '温柔旖旎')
  assert.equal(cue('战斗结束，你赢了这一战。师妹却再也回不来了。'), '悲壮之战')
  assert.equal(cue('古魔入侵，边城烽火四起。'), '史诗决战')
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
    离别重逢: ['骆集益 - 君莫思归'],
    激烈战斗: ['关大洲 - 鉴丹心'],
    史诗决战: ['离谱琴社 - 弥天 画江湖之不良人 民乐重奏', '薄彩生 - 赤黑诀别'],
    悲壮之战: ['楓葉落幕 - 快哉风'],
    RE专属战斗: ['海南DJ茂 - Una Mattina (DJ版)'],
    温柔旖旎: ['关大洲 - 奎文_H', '雪糕超人耶 - 一梦烟雨'],
    悲伤: ['仙侠道游戏 - 悲伤'],
  })) {
    assert.equal(music[mood].length, names.length, mood)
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
    ['她哽咽着落泪。', '无', '悲伤'],
    ['她哽咽着与师父诀别。', '无', '离别重逢'],
    ['久别重逢，她哽咽着落泪。', '无', '离别重逢'],
    ['双方厮杀，他喋血重伤，燃尽寿元挥剑斩向敌军。', '忧郁进行曲', '悲壮之战'],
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
  assert.equal(storyMood(truncateChatAt(chat, 3)), '悲伤')

  // A binding persists between floors, independently of the older aura flag.
  const turn = (text, system) => {
    const before = chat.variables.stats
    const patch = system ? { MudShooter的小卖部: { 系统名称: system } } : {}
    chat = appendAssistantReply(chat, chat.messages.length, '<maintext>' + text + '</maintext><vars>' + JSON.stringify(patch) + '</vars>',
      { title: '行走', action: 1, dice: 0, before }, before)
    return storyMood(chat)
  }
  assert.equal(turn('你在宗门休息。', 'Resident Evil −Sorrowful Night'), '清幽日常')
  assert.equal(turn('你与师姐切磋。'), 'RE专属战斗')
  const sparring = chat.messages.length - 1
  assert.equal(turn('你与师姐交手。', '天命主角系统'), '激烈战斗')
  assert.equal(storyMood(truncateChatAt(chat, sparring)), 'RE专属战斗')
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
