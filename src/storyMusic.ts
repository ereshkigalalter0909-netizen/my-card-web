import type { ChatSession } from './sillytavern/chat'
import { waveBody } from './sillytavern/wave-body.ts'
import type { War } from './worldEvents'

// Vite supplies asset URLs at build time. Missing recordings stay silent, with
// no requests for guessed URLs. Keep one entry per song across file formats.
const recordings = import.meta.env
  ? import.meta.glob<string>('./storyAudio/*.{mp3,m4a,ogg,wav,flac}', { eager: true, query: '?url', import: 'default' })
  : {}

function localTracks(...titles: string[]) {
  return titles.flatMap(title => {
    const name = './storyAudio/' + title
    const file = Object.keys(recordings).find(path => path.slice(0, path.lastIndexOf('.')) === name)
    return file ? [recordings[file]] : []
  })
}

// Each playlist accepts local public paths or direct HTTPS audio URLs. An empty
// list is deliberately silent. Do not use the title screen theme as a fallback.
export const playlists: Record<Mood | War, readonly string[]> = {
  清幽日常: localTracks('变奏的梦想 - 江上清风游', '羽肿 - 为霜', '月下散落出世 - 明月·水之语'),
  仙境空灵: [],
  市井繁华: localTracks('Antti Martikainen - Xian'),
  山野游历: localTracks('蓝云木 - 梦回长安', '凯枫 - 青山入画（古风纯音乐）'),
  神秘探索: localTracks('littlealone100 - 尸姬之梦', 'littlealone100 - 古墓迷宫'),
  紧张悬疑: localTracks('Really Slow Motion - The Gathering'),
  阴森诡谲: localTracks('littlealone100 - 悚 (无琵琶版)', 'littlealone100 - 夜探'),
  离别重逢: localTracks('骆集益 - 君莫思归'),
  激烈战斗: localTracks('关大洲 - 鉴丹心'),
  史诗决战: localTracks('离谱琴社 - 弥天 画江湖之不良人 民乐重奏', '薄彩生 - 赤黑诀别'),
  悲壮之战: localTracks('VOLT,Distress - 果宝特攻交响曲'),
  RE专属战斗: localTracks('海南DJ茂 - Una Mattina (DJ版)'),
  温柔旖旎: localTracks('关大洲 - 奎文_H', '雪糕超人耶 - 一梦烟雨'),
  悲伤: localTracks('仙侠道游戏 - 悲伤'),
  // 阴罗血祭、裂隙魔踪、永霜南征、陨星压境、烬夜之约
  yin: [], breach: [], frost: [], star: [], crown: [],
}
export type Mood = '清幽日常' | '仙境空灵' | '市井繁华' | '山野游历' | '神秘探索' | '阴森诡谲' |
  '紧张悬疑' | '激烈战斗' | '史诗决战' | '悲壮之战' | 'RE专属战斗' | '温柔旖旎' | '悲伤' | '离别重逢'

const combat = /厮杀|激战|交锋|斗法|搏杀|交手|反杀|迎战|劈斩|刀剑相撞|挥剑斩|出剑|杀入|轰击|出招|对决|剑气.{0,8}(?:斩|袭|刺|劈|纵横)/
const epicBattle = /决战|宗门大战|古魔入侵|魔军攻城/
const epicCombatContext = /决死一战|万军|两军|守城战|大军压境|万千修士|圣祖|魔将|兽潮/
// UID 274 ties the music to the equipped system, including friendly sparring.
const reSystem = /^(?:(?:resident\s*evil|re)(?:[\s−–—:_-]*sorrowful\s*night)?|sorrowful\s*night|生化危机)(?:\s*系统)?$/i
const reAction = /切磋|过招|生死相搏|交战|缠斗|激斗|死战|决战|(?:开始|展开|投入|进入)了?战斗|战斗(?:开始|爆发|打响)|扣动了?扳机|开枪|开火(?!做饭|生火|煮|烧|炼丹)|扫射|射击/
const inactiveCombat = /旁观|观战|观摩|观看|(?:邀|准备|约定|提议|想要|拒绝|还没|不曾|并非|不愿|请求|即将)[^，。]{0,10}(?:切磋|过招|交手|决战|战斗|开枪|开火|扣动)/

function reBattle(lines: string[], combatHint: boolean) {
  const active = lines.filter(line => !inactiveCombat.test(line))
  if (active.some(line => combat.test(line) || reAction.test(line))) return true
  return combatHint && active.length === lines.length
}

const offScene = /回想|想起|忆起|当年|传闻|听说|据说|传言|若是|假如|倘若|计划|打算|明日|未曾|并未|尚未/
const hollowVictory = /惨胜|虽胜犹败|虽胜如败|赢了.{0,12}(?:却|但).{0,5}输了/
const victory = /赢了|获胜|取胜|胜利|得胜|战胜|击退|击溃|守住了|保住了|打赢/
const loss = /(?:却|但|也).{0,6}(?:失去|永失|输掉)|(?:没能|未能|没法)再?(?:救|护住|守住|保住)|再也.{0,6}(?:回不来|没有回来|醒不过来|见不到|等不到)|无人欢呼|没有.{0,6}胜利的喜悦|只剩[下了]*[你我他她]一人/
const lovedOne = /挚友|至交|故友|至亲|亲人|爱人|兄弟|手足|同门|师父|师尊|恩师|师兄|师姐|师弟|师妹|道侣/
const sacrifice = /(?:燃烧|燃尽|献祭|耗尽)(?![^，。]{0,4}(?:敌人|对手|对方))[^，。]{0,8}(?:寿元|寿命|生命|神魂|魂魄|本源|元神)|燃尽.{0,6}精血|(?:燃烧|燃尽)了?(?:自己|自我)(?!的)|自爆了?(?:元婴|金丹|元神)|以命为祭|以身为祭|舍命|舍身|牺牲自己|同归于尽|明知必死/
const battleAction = /战斗|一战|死战|战场|断后|敌阵|敌军|魔军|迎敌|守城|挡下|挡住|杀敌|挥剑|最后一(?:剑|击|刀|枪)|掩护.{0,8}(?:撤|逃)/
const lastStand = /舍身赴死|慷慨赴死|向死而战|舍命断后|(?:掩护|撤退).{0,12}断后|悲壮之战|悲(?:壮|伤)的战斗/

// Read adjacent sentences together when the sacrifice and the blow are narrated separately.
function isTragicBattle(lines: string[], combatHint: boolean) {
  let previous = ''
  for (const line of lines) {
    if (!line.trim()) continue
    if (offScene.test(line) || /昔日(?!的)|如果|假设|没有(?!回来|.{0,6}胜利的喜悦)|不必|无需|并非|不是|未能(?!救|护|守|保)|棋局|下棋|赌局/.test(line)) {
      previous = ''
      continue
    }
    const moment = previous + '。' + line
    previous = line
    if (lastStand.test(line) || hollowVictory.test(line) || (victory.test(moment) && loss.test(moment))) return true
    if (lovedOne.test(line) && /兵戎相见|刀剑相向|拔剑相向/.test(line)) return true
    const target = line.match(/(?:含泪.{0,6}(?:斩向|刺向|挥剑)|亲手(?:斩杀|杀死)|手刃)([^，。]{1,10})/)
    if (target && lovedOne.test(target[1])) return true
    if (sacrifice.test(moment) && (combatHint || combat.test(moment) || epicBattle.test(moment) || battleAction.test(moment))) return true
  }
  return false
}

const finalParting = /诀别|永别|生离死别|生死离别|天人永隔|阴阳两隔|后会无期|再无相见之日|陨落|身死道消|魂飞魄散|与世长辞|咽下了?最后一口气/
const heartfeltGoodbye = /依依惜别|就此离别|(?:离别|临别)之际|(?:依依不舍|含泪|挥泪|洒泪|最后一次)[^，。]{0,8}(?:告别|道别|作别|送别|分别|离别)/
const reunion = /重逢|破镜重圆|(?:久别|阔别|一别|时隔|失散|多年未见|多年后|故人).{0,24}(?:重聚|团聚|相见|相逢|相认|重遇|再见|再会)|终于(?:重聚|团聚|相认)/
const unrealizedReunion = /(?:期盼|期待|盼望|希望|约定|等待|日后|来日|何时|有朝一日|终有一天|不曾|无法|并非|不是)[^，。终]{0,12}(?:重逢|重聚|团聚|相见|相逢|相认|重遇|再见|再会|破镜重圆)/g
const sorrow = /悲伤|悲痛|哀恸|伤感|难过|心酸|惆怅|失落(?!的)|失落的(?:神情|表情|眼神)|黯然神伤|离愁/
const tears = /哽咽|泣不成声|哭泣|泪水|含泪|落泪|眼眶泛红/
const joyfulTears = /喜极而泣|激动得落泪|(?:喜悦|幸福|感动)的泪水/

function isPartingOrReunion(line: string) {
  const current = line.replace(/(?:不是|并非|不会是|没到|不到|谈不上|不至于)(?:一场|一次|真正的)?(?:诀别|永别|生离死别|生死离别)/g, '')
  if (finalParting.test(current) || heartfeltGoodbye.test(current)) return true
  return reunion.test(current.replace(unrealizedReunion, ''))
}

const dramatic: [Mood, RegExp][] = [
  ['紧张悬疑', /埋伏|伏击|追杀|杀机|对峙|剑拔弩张|一触即发|危机|戒备|屏息|杀意|警觉|暗中窥伺/],
  ['阴森诡谲', /阴森|鬼哭|尸臭|阴风|厉鬼|死气弥漫|诈尸|毛骨悚然|诡异|恶咒|行尸/],
  ['温柔旖旎', /依偎|相拥|拥入怀|相吻|轻吻|十指相扣|耳鬓厮磨|含情脉脉|心意相通|温存|情愫|暧昧/],
]
const surroundings: [Mood, RegExp][] = [
  ['阴森诡谲', /墓穴|陵墓|古墓|鬼域|尸窟|乱葬岗|阴曹/],
  ['神秘探索', /秘境|遗迹|洞窟|洞府|古阵|密室|探宝|寻宝|禁地/],
  ['市井繁华', /城镇|城池|市集|闹市|坊市|酒馆|客栈|拍卖|茶楼|集市|城中|长街|庙会|庆典|张灯结彩/],
  // Arrival ends the flight cue. A distant gate can still be visible during the journey.
  ['清幽日常', /(?:回到|返回|抵达|进入|踏入|落在)了?(?:宗门|山门)/],
  ['仙境空灵', /仙山|仙境|仙宫|圣地|云海|御剑|飞升/],
  ['山野游历', /山林|荒野|野外|荒地|沙漠|雪地|海上|山野|远行|密林|荒漠|草原/],
  ['清幽日常', /(?:宗门|山门)(?!遥遥在望|隐约可见)|屋内|山村|房间|房中|屋中|品茗|闲聊|休息|散步|静坐/],
]
const emotionHints = new Map<unknown, Mood>([
  ['战斗酣畅', '激烈战斗'], ['战斗惨烈', '激烈战斗'], ['恐怖', '阴森诡谲'],
  ['紧张', '紧张悬疑'], ['悲伤', '悲伤'], ['喜庆', '市井繁华'], ['温馨', '温柔旖旎'],
])

// Evaluate a committed floor, never the stream, player request, memory, or a
// worldwide campaign that may still be active hundreds of miles away.
export function storyMood(chat: ChatSession): Mood {
  const { state, cardData } = chat.variables
  const last = chat.messages.at(-1)?.parsed
  const raw = last?.maintext?.trim() ?? ''
  const narration = waveBody(raw).story.replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"\n]*"/g, '')
  const scene = narration.split(/(?:战斗|切磋|比试|交手)(?:(?:已经|已)?结束|过后)|双方收手|战事已毕|战罢|战后|收剑入鞘|尘埃落定|危机解除|恢复平静|偃旗息鼓/).at(-1)!
  const lines = scene.split(/[。！？；\n]/)
  const present = lines.filter(line => !offScene.test(line) && !/昔日|没有|未能|不再/.test(line))
  const text = present.join('。')
  // UID 60 also sees dialogue and memories. Only trust a fresh change when
  // those passages could not have supplied it. Re's aura stays independent.
  const hint = scene === raw && present.length === lines.length
    ? emotionHints.get(last?.patch?.情感环境) : undefined
  const combatHint = hint === '激烈战斗'
  const system = state.MudShooter的小卖部?.已激活系统?.trim() ?? ''
  if (reSystem.test(system) && reBattle(present, combatHint)) return 'RE专属战斗'
  if (isTragicBattle(lines, combatHint)) return '悲壮之战'
  if (epicBattle.test(text)) return '史诗决战'
  if (combat.test(text) || combatHint) {
    return epicCombatContext.test(text) ? '史诗决战' : '激烈战斗'
  }
  // The same moment can carry tears, warmth or joy. Prefer the event over its emotion.
  if (present.some(isPartingOrReunion)) return '离别重逢'
  if (sorrow.test(text) || present.some(line => tears.test(line) && !joyfulTears.test(line))) return '悲伤'
  for (const [mood, pattern] of dramatic) if (pattern.test(text)) return mood
  if (hint && !(hint === '悲伤' && joyfulTears.test(text))) return hint
  const place = state.世界定位
  const locations = text.split(/[，。]/).reverse().filter(s => !/离开|走出|远离/.test(s))
  for (const source of [...locations, place.场景类型, place.当前场景, cardData?.当前环境]) {
    if (typeof source !== 'string') continue
    for (const [mood, pattern] of surroundings) if (pattern.test(source)) return mood
  }
  return '清幽日常'
}
