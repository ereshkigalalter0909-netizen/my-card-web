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
  激烈战斗: [], 史诗决战: [], 温柔旖旎: [], 悲伤离别: [], 突破登仙: [],
  // 阴罗血祭、裂隙魔踪、永霜南征、陨星压境、烬夜之约
  yin: [], breach: [], frost: [], star: [], crown: [],
}
export type Mood = '清幽日常' | '仙境空灵' | '市井繁华' | '山野游历' | '神秘探索' | '阴森诡谲' |
  '紧张悬疑' | '激烈战斗' | '史诗决战' | '温柔旖旎' | '悲伤离别' | '突破登仙'

const combat = /厮杀|激战|交锋|斗法|搏杀|交手|反杀|迎战|劈斩|刀剑相撞|挥剑斩|出剑|杀入|轰击|出招|对决|剑气.{0,8}(?:斩|袭|刺|劈|纵横)/
const epicBattle = /决战|宗门大战|古魔入侵|魔军攻城/
const epicCombatContext = /决死一战|万军|两军|守城战|大军压境|万千修士|圣祖|魔将|兽潮/
const dramatic: [Mood, RegExp][] = [
  ['突破登仙', /渡劫|雷劫降临|劫雷.{0,6}(?:落|劈)|破境|突破(?:瓶颈|境界|至|到|了|成功)|结成金丹|凝结元婴|证道成功|飞升上界/],
  ['悲伤离别', /泪水|诀别|永别|悲伤|离愁|陨落|哀恸|悲痛|哽咽|泣不成声|含泪|落泪|身死道消|故人重逢/],
  ['紧张悬疑', /埋伏|伏击|追杀|杀机|对峙|剑拔弩张|一触即发|危机|戒备|屏息|杀意|警觉|暗中窥伺/],
  ['阴森诡谲', /阴森|鬼哭|尸臭|阴风|厉鬼|死气弥漫|诈尸|毛骨悚然|诡异|恶咒|行尸/],
  ['温柔旖旎', /依偎|相拥|拥入怀|相吻|轻吻|十指相扣|耳鬓厮磨|含情脉脉|心意相通|温存|情愫|暧昧/],
]
const surroundings: [Mood, RegExp][] = [
  ['阴森诡谲', /墓穴|陵墓|古墓|鬼域|尸窟|乱葬岗|阴曹/],
  ['神秘探索', /秘境|遗迹|洞窟|洞府|古阵|密室|探宝|寻宝|禁地/],
  ['市井繁华', /城镇|城池|市集|闹市|坊市|酒馆|客栈|拍卖|茶楼|集市|城中|长街|庙会|庆典|张灯结彩/],
  ['仙境空灵', /宗门|山门|仙山|仙境|仙宫|圣地|云海|御剑|飞升/],
  ['山野游历', /山林|荒野|野外|荒地|沙漠|雪地|海上|山野|远行|密林|荒漠|草原/],
  ['清幽日常', /屋内|山村|房间|房中|屋中|品茗|闲聊|休息|散步|静坐/],
]
const emotionHints = new Map<unknown, Mood>([
  ['战斗酣畅', '激烈战斗'], ['战斗惨烈', '激烈战斗'], ['恐怖', '阴森诡谲'],
  ['紧张', '紧张悬疑'], ['悲伤', '悲伤离别'], ['喜庆', '市井繁华'], ['温馨', '温柔旖旎'],
])

// Evaluate a committed floor, never the stream, player request, memory, or a
// worldwide campaign that may still be active hundreds of miles away.
export function storyMood(chat: ChatSession): Mood {
  const { state, cardData, chronicle } = chat.variables
  const last = chat.messages.at(-1)?.parsed
  const previous = chat.messages.at(-2)?.variablesAfter?.chronicle
  const raw = last?.maintext?.trim() ?? ''
  const narration = waveBody(raw).story.replace(/“[^”]*”|「[^」]*」|『[^』]*』|"[^"\n]*"/g, '')
  const scene = narration.split(/战斗结束|战事已毕|战罢|战后|收剑入鞘|尘埃落定|危机解除|恢复平静|偃旗息鼓/).at(-1)!
  const lines = scene.split(/[。！？；\n]/)
  const present = lines.filter(line => !/回想|想起|忆起|昔日|当年|传闻|听说|据说|传言|若是|假如|倘若|计划|打算|明日|未曾|并未|没有|尚未|未能|不再/.test(line))
  const text = present.join('。')
  // UID 60 also sees dialogue and memories. Only trust a fresh change when
  // those passages could not have supplied it. Re's aura stays independent.
  const hint = scene === raw && present.length === lines.length
    ? emotionHints.get(last?.patch?.情感环境) : undefined
  if (chronicle && previous && previous.attained >= 0 && chronicle.attained > previous.attained) return '突破登仙'
  if (epicBattle.test(text)) return '史诗决战'
  if (combat.test(text) || hint === '激烈战斗') {
    return epicCombatContext.test(text) ? '史诗决战' : '激烈战斗'
  }
  for (const [mood, pattern] of dramatic) if (pattern.test(text)) return mood
  if (hint) return hint
  const place = state.世界定位
  const locations = text.split(/[，。]/).reverse().filter(s => !/离开|走出|远离/.test(s))
  for (const source of [...locations, place.场景类型, place.当前场景, cardData?.当前环境]) {
    if (typeof source !== 'string') continue
    for (const [mood, pattern] of surroundings) if (pattern.test(source)) return mood
  }
  return '清幽日常'
}
