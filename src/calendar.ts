// One common year throughout the realms. Absolute day zero is the start of year 0.
export type Fields = Record<string, unknown>
export function fields(value: unknown): Fields {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Fields : {}
}
export function count(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : 0
}
const lengths = [31,28,31,30,31,30,31,31,30,31,30,31]
export const YEAR = 365
export function parseDay(value: unknown) {
  const m = String(value).match(/(\d{1,9})年\s*(\d{1,2})月\s*(\d{1,2})[日号]/)
  if (!m) return
  const [,year,month,day] = m.map(Number)
  if (!year || !lengths[month-1] || day < 1 || day > lengths[month-1]) return
  return year * YEAR + lengths.slice(0,month-1).reduce((a,b)=>a+b,0) + day - 1
}
export function dateOf(day: number) {
  const year = Math.floor(day/YEAR)
  let rest = day % YEAR, month = 1
  while (rest >= lengths[month-1]) rest -= lengths[month++ - 1]
  const season = Math.floor(month % 12 / 3)
  return { year, month, day: rest+1, label:'苍玄历'+year+'年'+month+'月'+(rest+1)+'日',
    season: ['冬','春','夏','秋'][season], hint:['寒风短昼，水岸生薄冰','草木抽芽，细雨润土','日长暑盛，午后多雷雨','露重天清，林叶渐染'][season] }
}

// Cumulative time to reach a stage prevents a second charge after a narrated retreat.
export const stages = [
  ['凡人',100,1], ['炼体',150,12], ['筑基',300,48], ['金丹',800,120],
  ['元婴',2000,240], ['化神',5000,240], ['炼虚',10000,1200], ['合体',30000,3600],
  ['大乘',100000,12000], ['渡劫',300000,36000], ['人仙',1000000,120000],
  ['真仙',null,360000], ['太乙金仙',null,720000], ['大罗金仙',null,1440000],
  ['天道',null,0], ['超脱',null,0],
] as const
export const lifeLore = '苍玄历·境界寿元与修行年限（年，上限／一境基准）\n' +
  stages.map(([name,life,years])=>name+' '+(life??'无自然寿限')+'／'+years).join('，') +
  '。真仙系于法则，太乙可遭封印，大罗存于道印，天道系于位面，超脱不受岁月拘束。境界延寿只换总上限，归年延寿丹另添一甲子。'
export const demonLore = '古魔·蚀魂之族\n古魔生于魔界浊潮，角翼、鳞甲、长尾随血脉各异。男子多雄壮狰狞，女子多艳丽而擅设局，亦有异类。其胸中魔核吞吐魔气，尤好吸食修士魂魄，将残念炼作魂薪，吞得太急也会受怨念反噬。魔器以魔纹和血契驱动，灵力不能直接催动。噬魂幡摄魄，裂界锚稳住通路，战舰以魂炉供能。毁掉魂炉能削弱舰阵，净魂术可救尚未炼化的俘虏。位阶越高，过界越需稳定节点。'

export function stageDetails(value: unknown) {
  const gu = '一二三四五六七八九十'.indexOf(String(value).match(/([一二三四五六七八九十])转蛊/)?.[1] ?? '-')
  const equivalent = ['炼体','筑基','金丹','元婴','化神','炼虚','大乘','人仙','太乙金仙','超脱']
  const text = (equivalent[gu] ?? String(value)).split(/[（(]/)[0].replace(/练体|[练炼]气/,'炼体').replace('结丹','金丹').replace(/太乙(?!金仙)/,'太乙金仙').replace(/大罗(?!金仙)/,'大罗金仙')
  const index = stages.findIndex(([name])=>text.includes(name))
  if (index < 0) return
  const [,life,cost] = stages[index]
  const part = /圆满|巅峰|十[一二三]?层|1[0123]层/.test(text) ? 3 : /后期|[七八九789]层/.test(text) ? 2 : /中期|[四五六456]层/.test(text) ? 1 : 0
  const years = stages.slice(0,index).reduce((sum,s)=>sum+s[2],0) + cost*part/4
  return {index,part,life, days:Math.ceil(years*YEAR)}
}
export function stage(value:unknown){
  const s=stageDetails(value)
  if(s)return {life:s.life,days:s.days}
}
export type Clock = { day:number; birth:number; bonus:number; attained:number; since:number }
export function startClock(raw: Fields, age?: number): Clock {
  const p = fields(raw.用户面板)
  const day = parseDay(fields(raw.世界定位).时间) ?? 4500*YEAR
  return { day, birth:day-(count(Number(p.年龄)) || count(age) || 18)*YEAR, bonus:0,
    attained:stage(p.修为境界)?.days ?? -1, since:day }
}
export function vitality(clock:Clock, realm:unknown) {
  const age = Math.floor((clock.day-clock.birth)/YEAR)
  const life = stage(realm)?.life
  const cap = life == null ? life : life+clock.bonus
  const left = cap == null ? cap : Math.max(0,cap-age)
  return {age,cap,left, label:left===undefined ? '寿限未明' : left===null ? '无自然寿限' : left===0 ? '寿元已尽' : '余寿'+left+'年'}
}

export function advanceClock(clock: Clock, raw:Fields, report:Fields, story:string, trainingSpeed=1) {
  const world = fields(raw.世界定位)
  const proposed = parseDay(world.时间) ?? clock.day
  const elapsed = Math.min(count(report.经过天数),10000000*YEAR)
  let next = Math.max(clock.day+elapsed,proposed-clock.day <= 10000000*YEAR ? proposed : clock.day)
  const achieved = stage(fields(raw.用户面板).修为境界)?.days
  if (achieved!==undefined && achieved>clock.attained) {
    if (clock.attained>=0 && !/恢复(?:了|至|到)?(?:昔日|原有|原本)?修为|修为(?:已|尽|重新)?恢复|重回巅峰|解开.{0,6}修为封印/.test(story)) {
      next = Math.max(next,clock.since+Math.ceil((achieved-clock.attained)/trainingSpeed))
    }
    clock.attained = achieved
    clock.since = next
  }
  clock.day = next
  const time = String(world.时间).match(/(?:日|号)([ 　·，,]*(?:[子丑寅卯辰巳午未申酉戌亥]时|清晨|黎明|正午|黄昏|深夜|夜半|傍晚|凌晨|\d{1,2}[:：]\d{2}))/)?.[1]
  world.时间 = dateOf(next).label + (time ?? '')
}
