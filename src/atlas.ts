import data from './atlas-places.json' with { type: 'json' }
import type { ZhutianGameState } from './gameState'
import type { LorebookEntry } from './sillytavern/importer'

export const places = (data as [string,string,string,number,number,string][]).map(([region,kind,name,x,y,description]) =>
  ({region,kind,name,x,y,description, major: kind === 'R' || kind === 'S'}))
export type Place = typeof places[number]
const aliases: Record<string,string> = { 中州神陆:'中州', 东荒妖域:'东荒', 西星山村:'南疆西星' }
function mentions(text: string, p: Place) {
  return text.includes(p.name) || !!aliases[p.name] && text.includes(aliases[p.name])
}
export function locate(state: ZhutianGameState) {
  const w = state.世界定位
  if (w.当前界域 !== '凡界') return
  const parts = [w.当前场景,w.当前区域,w.当前大域]
  for (const major of [false,true]) for (const part of parts) {
    const match = places.find(p => p.major === major && mentions(part,p))
    if (match) return match
  }
}

type Lead = {uid:number; sites:string[]; title:string; hint:string; flag?:string; people?:string[]}
const leads: Lead[] = [
  {uid:263, sites:['九龙葬仙陵','东明皇朝'],title:'九龙葬仙陵',people:['古月阴荒'],hint:'循东明皇朝地底的线索入陵，探清血河与九龙大阵的关系。'},
  {uid:264, sites:['碧血洞','十万大山'],title:'碧血洞',people:['古月阴荒'],hint:'与古月阴荒深入十万大山，寻找藏于桃源的衣冠冢。'},
  {uid:265, sites:['荡魔谷'],title:'荡魔谷',people:['古月阴荒'],hint:'趁百年之期入谷，查验镇魔阵眼，提防封印下的异动。'},
  {uid:266, sites:['深渊龙宫','东海'],title:'深渊龙宫',people:['古月阴荒'],hint:'潜入东海深渊漩涡，寻访无人龙宫，留意盘踞其中的双蛟。'},
  {uid:18, sites:['酒泉城','万魔窟','幽冥魔宗','烂陀山'],title:'西漠佛魔暗流',flag:'event_undercover_state',hint:'化神期，佛魔两道摩擦渐起。赴酒泉城探查万魔窟的秘密拍卖，所受密令随宗门而异。'},
  {uid:18, sites:['中州论道台'],title:'万仙武道大会',flag:'event_tournament_state',hint:'百年一度，七方势力齐集中州论道台，争夺气运魁首与太初秘境钥匙。'},
  {uid:18, sites:['神锻天宫'],title:'神锻逼婚',people:['林微月','罗元'],hint:'万仙大会落幕后，林微月以灵蚕传来血书。距神锻天宫大婚只余七日。'},
  {uid:230, sites:['常夜幕府','鸣神风暴'],title:'雷海孤岛的叹息',people:['月咏'],flag:'东瀛_专属事件状态',hint:'在东瀛遇见月咏，探明鸣神风暴的根源，寻找解除海岛封锁的办法。'},
]
export function atlasDetails(place: Place, state: ZhutianGameState, entries: LorebookEntry[], flags: Record<string,unknown>) {
  const here = locate(state)
  const nearby = (p: Place) => p === place || place.kind === 'R' && place.name === p.region
  const sites = places.filter(nearby)
  const matches = (text: string) => sites.some(p => mentions(text,p))
  const people = new Set<string>()
  const tasks = new Map<string,{status:string; hint:string}>()
  const w = state.世界定位
  if (here && nearby(here)) {
    state.在场人物.forEach(person => people.add(person.姓名))
    if (w.当前事件 && !['无','暂无'].includes(w.当前事件)) tasks.set(w.当前事件,{status:'当前事件',hint:w.当前场景 + ' · ' + w.当前区域})
  }
  if (w.当前界域 === '凡界') for (const person of w.区域人物) {
    if (matches(person.当前位置) || (place.kind === 'R' && here && nearby(here))) people.add(person.姓名)
  }
  // Worldbook title paths are location associations, not proof of physical presence.
  for (const entry of entries) {
    const path = String(entry.comment ?? '').split(/[-_]/)
    if (!/^(中州|北原|南疆|西漠|东荒|四海|东瀛|凡界|天命神教)/.test(path[0])) continue
    const last = path.pop()?.split('/')[0]
    const court = path.includes('大雍') && sites.some(p=>p.name==='天启城')
    if (!last || !(matches(path.join('-')) || court)) continue
    const person = entry.character || (path.length >= 2 || path[0] === '天命神教' ? last : '')
    if (person && !/试炼|秘境|事件|剧情/.test(person) && !places.some(p=>p.name===person)) people.add(person)
  }
  if (sites.some(p=>p.name==='西星山村') && entries.some(e=>e.comment==='南疆-古月阴荒')) people.add('古月阴荒')
  const quests = [...state.剧情标记.天命主线,...state.剧情标记.红尘支线]
  const sect = state.用户面板.所属势力
  const rules = [...leads]
  if (sect && matches(sect)) rules.push({uid:18,sites:[place.name],title:'真传序列夺位战',flag:'event_yuanying_comp_state',hint:'初入元婴，宗门演武钟响。参加真传序列大比，争夺核心洞府与神通传承。'})
  for (const lead of rules) {
    if (!lead.sites.some(matches) || !entries.some(e=>Number(e.uid)===lead.uid && e.content?.includes(lead.title))) continue
    lead.people?.forEach(name => people.add(name))
    const phase = lead.flag ? Number(flags[lead.flag]) : 0
    if (!quests.some(q=>q.标题.includes(lead.title))) tasks.set(lead.title,{status:phase===2?'已完成':phase===1?'进行中':'线索',hint:lead.hint})
  }
  for (const q of quests) {
    if (matches(q.标题 + ' ' + q.提示) || rules.some(r=>r.sites.some(matches) && q.标题.includes(r.title))) {
      tasks.set(q.标题,{status:q.状态,hint:q.提示 || q.奖励 || '暂无更多描述'})
    }
  }
  return { people:[...people], tasks:[...tasks] }
}
