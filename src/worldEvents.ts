import { YEAR, fields, startClock, type Clock, type Fields } from './calendar.ts'

export const events = {
  snow:['北原白灾','北风越过冽风关，雪明城的炊烟一夜之间少了大半。','北境商路断绝，雪明城、寒溯城须突围。','运粮赈灾或等待解冻。','mortal'],
  mortal:['凡境遗珍','封尘多年的洞府重现灵光，各方修士闻讯而来。','传闻未必属实，宝物只在秘境深处。','亲赴秘境探宝，成功后领取一次。','medicines'],
  spirit:['灵境异闻','灵潮退去，古禁制露出一道缝隙。','寻宝者齐聚，机缘有时限。','亲赴秘境探宝，成功后领取一次。','immortal'],
  yin:['阴罗血祭','阴罗宗挥师南下，欲借血魂禁灭术祭炼生灵。北原天家在冽风关布防。','两军僵持，十年后防线将逐步崩溃。','二十年内破坏血祭或斩杀阴罗宗主。','shadows'],
  tide:['百年兽潮','群兽围城，钧天溟海的航标相继熄灭。','灵界跨陆只准传送。海兽更强，疗伤丹涨价。','突围可进入封城。击退兽潮或坚守至退潮。','beast'],
  trial:['飞灵圣试','天鹏圣城鸣钟，诸支圣子携羽符齐聚南皋。','每二百年开一次试炼。','前往天鹏圣城，通过试炼可得圣羽。','sect'],
  storm:['逆灵风暴','地脉倒卷，灵气凝成青色风刃，千帆蜃市城的灯塔逐盏熄灭。','海岸灵植枯萎，千帆蜃市城暂时封闭。','修复定风阵或等待风暴平息。','immortal'],
  breach:['裂隙魔踪','魔界发现空间薄弱节点，三股先锋偷渡。裂隙无法承受圣祖真身。','小势力先陷，大夏与魔军相持，多处边境告急。','分别击溃三股主力，或击败各军统领。','demon'],
  frost:['永霜南征','燕北冥夺得玄冥骨玺，点化亡者，遣两位霜将率骨龙越过镇霜长关。','永霜死廷（又称永霜死庭）占领区常冬，燕北冥无法久离冰冠王庭。','斩杀两位出征霜将，玄晦须连命匣一并摧毁。','shadows'],
  star:['陨星压境','陨星圣祖斯瑞格斯亲征。飞天战舰载着魔将、战车与魔兽穿越界门。','边城迅速陷落，各族居民遭奴役。收复后重建百年。','击败魔将再挑战陨星，或向圣祖借势。','demon'],
  crown:['烬夜之约','斩魔之约尚未履行。巴尔召集旧部，魔界王座虚悬。','灵界入侵结束，魔界诸军争位。','扶巴尔登基，或以三方信任与联姻自立。','demon'],
} as const
export type Kind = keyof typeof events
export type Campaign = {
  kind:Kind; start:number; until?:number; place:string; prize?:string; goals:string[]; done:string[]
  lichDead?:boolean; phylacteryBroken?:boolean; ally?:string; alliedAt?:number; freed:string[]; end?:number; result?:string
}
export type Chronicle = Clock & {
  seed:number; first:number; ready:number; current?:Campaign; past:Campaign[]
  next:Partial<Record<Kind,number>>; ruins:Record<string,number>; fallen?:boolean; ruler?:string
  receipts:string[]
}
const mortalSites=['九龙葬仙陵','碧血洞','荡魔谷','深渊龙宫']
const spiritSites=['东溟扶桑礁','断戈星墟','玄黄镇渊陵','万木青冢','锁兵古陵','太素悬星阁','玄蛇鬼沼']
const generals=['玄晦','陆沉霜','白挽月','刑骨']
const starGenerals=['断岳魔将','焚羽魔将','沉渊魔将']
const allies=['惛飏','绯晏','巴尔']
const identities:Record<string,string[]>={
  惛飏:['惛飏','惛飏圣祖','幻梦圣祖','幻梦'],绯晏:['绯晏','绯晏圣祖','萨洛美'],
  巴尔:['巴尔','烬夜','烬夜圣祖','烬夜圣祖巴尔'],陨星圣祖:['陨星圣祖','陨星','斯瑞格斯'],
  阴罗宗主:['阴罗宗主','阴罗宗宗主'],
  玄晦:['玄晦','霜相大巫妖'],陆沉霜:['陆沉霜','霜陨死骑'],白挽月:['白挽月','寒魄女妖'],刑骨:['刑骨','霜骸龙将'],
}
export function samePerson(key:string,person:string){
  const names=identities[person]??[person]
  return key.split(/[（(]/)[0].split(/[·•]/).some(n=>names.includes(n.trim().replace(/^新/,'')))
}
const fronts = {
  star:['镇渊寒溟城','云苕城','千羽坊市','霸下城'],
  frost:['镇霜长关','太和山','镇渊寒溟城'],
  breach:['千羽坊市','千帆蜃市城','云苕城'],
  yin:['冽风关','寒溯城','雪明城'],
}
const cycles = {
  snow:[4512,47,120,0], mortal:[4525,39,3*YEAR,120], spirit:[4532,53,3*YEAR,211],
  tide:[4600,100,YEAR,131], trial:[4650,200,2*YEAR,70], storm:[4573,137,180,245],
} as const
type Periodic = keyof typeof cycles
export type War = Exclude<Kind,Periodic>
export function isWar(e:Campaign):e is Campaign & {kind:War} {return !periodic(e.kind)}
function periodic(kind:Kind):kind is Periodic {return Object.hasOwn(cycles,kind)}
function random(seed:number, salt:number, length:number) {
  let n = Math.imul(seed ^ salt,0x45d9f3b)
  n = Math.imul(n ^ (n >>> 16),0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) % length
}
export function beastRisk(c:Chronicle){
  return c.current?.kind==='tide' && random(c.seed,c.day+827,100)<70
}
export function validChronicle(value:unknown) {
  const c=fields(value)
  const day=(v:unknown)=>Number.isSafeInteger(v) && Number(v)>=0 && Number(v)<1e12
  const strings=(v:unknown)=>Array.isArray(v) && v.every(s=>typeof s==='string')
  const record=(v:unknown)=>fields(v)===v
  const campaign=(v:unknown)=>{
    const e=fields(v)
    return typeof e.kind==='string' && Object.hasOwn(events,e.kind) && day(e.start) &&
      (e.until===undefined || day(e.until)) && typeof e.place==='string' &&
      strings(e.goals) && strings(e.done) && strings(e.freed) &&
      ['ally','prize','result'].every(k=>e[k]===undefined||typeof e[k]==='string')
  }
  return [c.day,c.since,c.ready,c.seed,c.bonus,c.first].every(day) &&
    Number.isSafeInteger(c.birth) && Number.isSafeInteger(c.attained) &&
    record(c.next) && Object.entries(fields(c.next)).every(([k,d])=>k!=='crown'&&Object.hasOwn(events,k)&&day(d)) &&
    record(c.ruins) && Object.values(fields(c.ruins)).every(day) && strings(c.receipts) &&
    (c.current===undefined||campaign(c.current)) &&
    Array.isArray(c.past) && c.past.every(e=>campaign(e)&&day(fields(e).end))
}
export function initChronicle(raw:Fields, age?:number, seed=crypto.getRandomValues(new Uint32Array(1))[0]):Chronicle {
  const clock = startClock(raw,age)
  const first = 5500+random(seed,61,201)
  const next:Chronicle['next'] = {}
  if(clock.day < 4720*YEAR) next.yin = 4700*YEAR
  if(clock.day < 6100*YEAR) next[random(seed,56,2)?'breach':'frost'] = first*YEAR
  next.star = 6100*YEAR
  for(const [key,[year,period,,offset]] of Object.entries(cycles)){
    const firstDay = year*YEAR+offset
    next[key as Periodic] = firstDay+Math.max(0,Math.ceil((clock.day-firstDay)/(period*YEAR)))*period*YEAR
  }
  const c = {...clock,seed,first,next,ready:0,past:[],ruins:{},receipts:[]}
  advanceEvents(c)
  return c
}
export function create(c:Chronicle,kind:Kind,start:number):Campaign {
  const pick = (salt:number,n:number)=>random(c.seed,start+salt,n)
  const e:Campaign={kind,start,place:'灵界',goals:[],done:[],freed:[]}
  if(periodic(kind)) e.until=start+cycles[kind][2]
  switch(kind){
    case 'snow': return {...e,place:'北境',goals:['赈灾']}
    case 'mortal':
    case 'spirit': {
      const sites=kind==='mortal'?mortalSites:spiritSites
      const loot=kind==='mortal'?['渡厄莲','玄霜兰','照影古镜','藏锋剑诀']:['九华灵髓','天风灵印','太素观星经']
      return {...e,place:sites[pick(1,sites.length)],prize:loot[pick(2,loot.length)],goals:['寻获遗珍']}
    }
    case 'tide': return {...e,place:pick(7,2)?'钧天溟海':'皞荼大陆',goals:['击退兽潮']}
    case 'trial': return {...e,place:'天鹏圣城',goals:['通过试炼'],prize:'飞灵圣羽'}
    case 'storm': return {...e,place:'千帆蜃市城',goals:['修复定风阵']}
    case 'yin': return {...e,place:'北境',until:start+20*YEAR,goals:['破除血祭']}
    case 'breach': return {...e,goals:['裂隙先锋军','蚀魂中军','玄甲后军']}
    case 'frost': {
      const pool=[...generals], a=pool.splice(pick(3,4),1)[0]
      return {...e,place:'颛顼大陆',goals:[a,pool[pick(4,3)]]}
    }
    case 'star': return {...e,goals:[...starGenerals,'陨星圣祖']}
    case 'crown': return {...e,place:'魔界',goals:['惛飏','惛飏军','绯晏','绯晏军','巴尔登基']}
  }
}
export function occupied(e:Campaign, day:number) {
  const k=e.kind
  if(k!=='frost'&&k!=='breach'&&k!=='star'&&k!=='yin')return []
  const pace=k==='yin'?10*YEAR:k==='star'?YEAR:8*YEAR
  // Slower advances cannot retroactively liberate occupied towns.
  const delay=k==='star' && e.alliedAt ? Math.max(0,day-e.alliedAt)*.75 : 0
  const taken=Math.floor((day-e.start-delay)/pace)+(k==='yin'?0:1)
  return fronts[k].slice(0,taken).filter(name=>!e.freed.includes(name))
}
export function closed(e?:Campaign) {
  if(e?.kind==='snow') return ['雪明城','寒溯城']
  if(e?.kind==='storm') return [e.place]
  if(e?.kind==='tide') return e.place==='钧天溟海'?['镇渊寒溟城','千帆蜃市城']:['霸下城','阳翟城']
  return []
}
export function finish(c:Chronicle,day:number,result:string) {
  const e=c.current!
  if(e.kind==='star') for(const city of occupied(e,day)) c.ruins[city]=day+100*YEAR
  c.past.push({...e,end:day,result})
  if(c.past.length>36)c.past.splice(c.past.findIndex(item=>periodic(item.kind)),1)
  c.ready=day+(periodic(e.kind)?YEAR:10*YEAR)
  delete c.current
}
// Only one front can be active. Recurrences keep their original cadence, even after a long delay.
export function advanceEvents(c:Chronicle) {
  for(const [name,end] of Object.entries(c.ruins)) if(end<=c.day) delete c.ruins[name]
  while(true){
    if(c.current){
      const {kind,until}=c.current
      if(!until || until>c.day)return
      if(kind==='yin') c.fallen=true
      finish(c,until,kind==='yin'?'血祭告成，天家重创，尸潮外溢。宗主踏入化神中期，炼成血魂禁灭术。':'时限已过')
    }
    // Coalesce missed minor cycles on exceptionally long retreats, never skip a unique war.
    const nextWar = Math.min(c.day,...Object.entries(c.next).filter(([k])=>!periodic(k as Kind)).map(([,v])=>v))
    const horizon=Math.max(c.ready,nextWar-300*YEAR)
    for(const key of Object.keys(c.next) as Kind[]){
      if(!periodic(key))continue
      const step=cycles[key][1]*YEAR, due=c.next[key]!
      if(horizon-due>step)c.next[key]=due+Math.floor((horizon-due)/step)*step
    }
    const [kind] = (Object.keys(c.next) as Kind[]).sort((a,b)=>c.next[a]!-c.next[b]!)
    if(!kind)return
    const start=Math.max(c.ready,c.next[kind]!)
    if(start>c.day)return
    if(periodic(kind)){
      const period=cycles[kind][1]*YEAR
      c.next[kind]! += (1+Math.floor((start-c.next[kind]!)/period))*period
    }else delete c.next[kind]
    c.current=create(c,kind,start)
  }
}
export function trusted(raw:Fields){
  const bonds=Object.entries(fields(raw.角色面板))
  return allies.filter(ally=>bonds.some(([name,p])=>samePerson(name,ally)&&Number(fields(p).好感度)>=100))
}
export function actions(e:Campaign,raw:Fields,day:number){
  const choices=e.goals.filter(n=>!e.done.includes(n))
  const trust=trusted(raw)
  if(e.kind==='star'){
    const list=choices.length===1 ? choices : choices.slice(0,-1)
    if(!e.ally)list.push(...trust.map(n=>n==='巴尔'?'斩魔密谈':n+'牵制'))
    return [...list,...occupied(e,day).map(city=>'收复'+city)]
  }
  if(e.kind==='crown'){
    const list=choices.length===1 ? choices : choices.slice(0,-1)
    if(trust.length===3&&!e.done.length)list.push('联姻自立')
    return list
  }
  return choices
}
export function placeStatus(c:Chronicle,place:string) {
  const e=c.current
  const out:string[]=[]
  if(e){
    const held=occupied(e,c.day).filter(city=>place.includes(city))
    const blocked=closed(e).filter(city=>place.includes(city))
    if(held.length)out.push(held.join('、')+(e.kind==='frost'?'常冬，亡灵占据':'已陷落'))
    if(blocked.length)out.push(blocked.join('、')+'封锁，须突围入城')
  }
  if(c.fallen&&/北原|北境|冽风关|寒溯城|雪明城/.test(place))out.push('天家式微，行尸出没')
  for(const [name,end] of Object.entries(c.ruins)){
    if(place.includes(name))out.push(name+'残垣待修，商路萧条，物价上浮五成，重建尚余'+Math.ceil((end-c.day)/YEAR)+'年')
  }
  return out.join('。')
}
export function effects(c:Chronicle){
  const out=[]
  if(c.fallen)out.push('北境天家重创，炼尸行尸外溢，阴罗宗主化神中期，掌血魂禁灭术。')
  if(c.ruler)out.push(c.ruler+'统御魔界，在位期间两界永结盟好。')
  if(Object.keys(c.ruins).length)out.push(placeStatus(c,Object.keys(c.ruins).join('、')))
  return out
}
