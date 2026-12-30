import { spiritLeads } from './atlas-spirit-leads.ts'
import immortalData from './atlas-immortal.json' with { type: 'json' }
import { immortalCity, immortalLeads, immortalPeople, immortalTitles } from './atlas-immortal.ts'
import demonData from './atlas-demon.json' with { type: 'json' }
import { demonCity, demonLeads, demonPeople, demonTitles } from './atlas-demon.ts'
import { atlasIndex, atlasRealm, listedRoster, landmarksFor, resolvePosition, type Association } from './atlas-lore.ts'
import data from './atlas-places.json' with { type: 'json' }
import spiritData from './atlas-spirit.json' with { type: 'json' }
import type { ZhutianGameState } from './gameState'
import { mortalPeople, spiritPeople } from './atlas-people.ts'

export type AtlasRealm = '凡界' | '灵界' | '魔界' | '仙界'
export type AtlasLayer = AtlasRealm | '水下'
// Older callers pass a boolean for the spirit chart.
export function mapRealm(selector:AtlasLayer | boolean):AtlasRealm {
  if (typeof selector==='boolean') return selector ? '灵界' : '凡界'
  return selector==='水下' ? '灵界' : selector
}
const readPlaces = (rows: (string|number)[][], realm: AtlasRealm) =>
  (rows as [string,string,string,number,number,string][]).map(([region,kind,name,x,y,description]) => ({
    region,kind,name,x,y,description, major: kind === 'R' || kind === 'S',
    layer: (region==='沧渊鲛国' ? '水下' : realm) as AtlasLayer,
  }))
export const places = readPlaces(data,'凡界')
export const spiritPlaces = readPlaces(spiritData,'灵界')
export const demonPlaces = readPlaces(demonData,'魔界')
export const immortalPlaces = readPlaces(immortalData,'仙界')
export const realmPlaces={凡界:places,灵界:spiritPlaces,魔界:demonPlaces,仙界:immortalPlaces}
export type Place = typeof places[number]

const standardLandmarks=landmarksFor(places)
export const spiritLandmarks=landmarksFor(spiritPlaces)
export const demonLandmarks=landmarksFor(demonPlaces)
export const immortalLandmarks=landmarksFor(immortalPlaces)
const mortalRoster=listedRoster(standardLandmarks,mortalPeople)
const spiritRoster=listedRoster(spiritLandmarks,spiritPeople)
const demonRoster={...listedRoster(demonLandmarks,demonPeople),aliases:new Map(Object.entries(demonTitles))}
const immortalListed=listedRoster(immortalLandmarks,immortalPeople)
const immortalRoster={
  ...immortalListed,
  visible:new Set(immortalListed.links.map(([,name])=>name)),
  aliases:immortalTitles,
}
const rosters={凡界:mortalRoster,灵界:spiritRoster,魔界:demonRoster,仙界:immortalRoster}
export function locate(state: ZhutianGameState, landmarks=standardLandmarks) {
  const w = state.世界定位
  if (w.当前界域 !== atlasRealm(landmarks)) return
  return resolvePosition([w.当前场景,w.当前区域,w.当前大域],landmarks)
}

type Lead = {uid:number; keyword?:string; sites:string[]; title:string; hint:string; flag?:string; people?:string[]}
const leads: Lead[] = [
  {uid:18, sites:['登仙台'],title:'龙门之跃',hint:'结成金丹之后，前往登仙台参加招新大典，听取各宗门的邀请，决定归属。'},
  {uid:267, sites:['凛极神垣','阴罗宗'],title:'天家血仇',people:['天婵变'],hint:'拜访北境主城的天婵变，调查阴罗宗四大仙僵与天家旧案。'},
  {uid:263, sites:['九龙葬仙陵','东明皇朝'],title:'九龙葬仙陵',people:['古月阴荒'],hint:'循东明皇朝地底的线索入陵，探清血河与九龙大阵的关系。'},
  {uid:264, sites:['碧血洞','十万大山'],title:'碧血洞',people:['古月阴荒'],hint:'与古月阴荒深入十万大山，寻找藏于桃源的衣冠冢。'},
  {uid:265, sites:['荡魔谷'],title:'荡魔谷',people:['古月阴荒'],hint:'趁百年之期入谷，查验镇魔阵眼，提防封印下的异动。'},
  {uid:266, sites:['深渊龙宫','东海'],title:'深渊龙宫',people:['古月阴荒'],hint:'潜入东海深渊漩涡，寻访无人龙宫，留意盘踞其中的双蛟。'},
  {uid:18, sites:['酒泉城','万魔窟','幽冥魔宗','烂陀山'],title:'西漠佛魔暗流',flag:'event_undercover_state',hint:'化神期，佛魔两道摩擦渐起。赴酒泉城探查万魔窟的秘密拍卖，所受密令随宗门而异。'},
  {uid:18, sites:['中州论道台'],title:'万仙武道大会',flag:'event_tournament_state',hint:'百年一度，七方势力齐集中州论道台，争夺气运魁首与太初秘境钥匙。'},
  {uid:18, sites:['神锻天宫'],title:'神锻逼婚',people:['林微月','罗元'],hint:'万仙大会落幕后，林微月以灵蚕传来血书。距神锻天宫大婚只余七日。'},
  {uid:230, sites:['常夜幕府','鸣神风暴'],title:'雷海孤岛的叹息',people:['月咏'],flag:'东瀛_专属事件状态',hint:'在东瀛遇见月咏，探明鸣神风暴的根源，寻找解除海岛封锁的办法。'},
]

export function atlasLeads(state:ZhutianGameState, selector:AtlasLayer | boolean):Lead[] {
  const realm=mapRealm(selector)
  if (realm==='魔界') return demonLeads
  if (realm==='仙界') return immortalLeads
  if (realm==='灵界') return spiritLeads
  const sect=state.用户面板.所属势力
  const rules=[...leads]
  const home=sect && resolvePosition([sect],standardLandmarks)
  if (home && !home.major) rules.push({uid:18,sites:[home.name],title:'真传序列夺位战',flag:'event_yuanying_comp_state',hint:'初入元婴，宗门演武钟响。参加真传序列大比，争夺核心洞府与神通传承。'})
  return rules
}

export function indexAtlas(state:ZhutianGameState, flags:Record<string,unknown>, selector:AtlasLayer | boolean=false) {
  const realm=mapRealm(selector)
  const roster=rosters[realm]
  return {...atlasIndex(roster,state,flags),active:atlasLeads(state,realm),aliases:roster.aliases}
}

export function atlasDetails(place: Place, state: ZhutianGameState, flags: Record<string,unknown>, index=indexAtlas(state,flags,place.layer)) {
  const {landmarks,byPerson,active}=index
  const realm=mapRealm(place.layer)
  const here = locate(state,landmarks)
  const nearby = (p: Place) => p === place || (place.kind === 'R' && place.name === p.region)
    || (realm==='仙界' && immortalCity[p.name]===place.name)
    || (realm==='魔界' && demonCity[p.name]===place.name)
    || (place.name==='钧天溟海域' && p.layer==='水下')
    || (place.kind==='S' && p.region==='四海' && p.name.startsWith(place.name))
  const sites = realmPlaces[realm].filter(nearby)
  const otherLandmarks = Object.values(rosters).map(r=>r.landmarks).filter(map=>map!==landmarks)
  // Consume longer aliases first, e.g. 太古地渊 (冥翎渊) before the separate 地渊.
  const destinations=[...landmarks].sort(([a],[b])=>b.length-a.length)
  const localContacts:string[]=[]
  if(place.layer!=='凡界') for(const [name,links] of index.taskContacts) {
    if(name.length>=2 && links.length===1 && nearby(links[0].place)) localContacts.push(name)
  }
  const matches = (text: string) => {
    // Ignore obsolete 中州 prefixes in saved destinations without losing other stops.
    let route=text.replace(/中州(?:神陆)?[\s·/的：:—-]*(?=天庭|监天塔|(?:天地一家)?大爱盟)/g,'')
    let namedSite=false
    for (const [key,p] of destinations) {
      if (!route.includes(key)) continue
      route=route.replaceAll(key,' ')
      namedSite=true
      if (!nearby(p)) continue
      if (otherLandmarks.some(map=>map.has(key))) {
        // 两界罅地 has an entrance on each side. Prefer a qualified name in a quest.
        const named=Object.keys(rosters).filter(r=>text.includes(r))
        const fallback=named.length===1 ? named[0] : state.世界定位.当前界域
        const stops=text.split(key).slice(0,-1)
        if (!stops.some(stop=>{
          const prefix=stop.match(/(凡界|灵界|魔界|仙界)(?:[·\s/：:—-]+[\u4e00-\u9fa5]+(?:大陆|仙域))?[·\s/：:—-]*$/)?.[1]
          const region=stop.match(/([\u4e00-\u9fa5]{2}仙域)[·\s/：:—-]*$/)?.[1]
          if (!prefix && region && immortalLandmarks.get(region)?.major) return realm==='仙界'
          return (prefix ?? fallback)===realm
        })) continue
      }
      return true
    }
    // A named destination takes precedence over a contact's usual residence.
    if (place.layer==='凡界' || namedSite || Object.keys(rosters).some(r=>r!==realm && route.includes(r)) || otherLandmarks.some(map=>[...map.keys()].some(key=>route.includes(key)))) return false
    return localContacts.some(name=>route.includes(name)) ||
      [...index.aliases ?? []].some(([alias,name])=>localContacts.includes(name) && route.includes(alias))
  }
  const linked=(lead:Lead)=>sites.some(p=>lead.sites.includes(p.name))
  const people = new Map<string,Association>()
  for (const [name,links] of byPerson) {
    const match=links.find(link=>nearby(link.place))
    if(match) people.set(name,match)
  }
  const tasks = new Map<string,{status:string; hint:string}>()
  const w=state.世界定位
  if (here && nearby(here) && w.当前事件 && !['无','暂无'].includes(w.当前事件)) {
    tasks.set(w.当前事件,{status:'当前事件',hint:w.当前场景 + ' · ' + w.当前区域})
  }
  const quests = [...state.剧情标记.天命主线,...state.剧情标记.红尘支线]
  for (const q of quests) {
    if (matches(q.标题 + ' ' + q.提示) || active.some(r=>linked(r) && q.标题.includes(r.title))) {
      tasks.set(q.标题,{status:q.状态,hint:q.提示 || q.奖励 || '暂无更多描述'})
    }
  }
  for (const lead of active) {
    if (!linked(lead)) continue
    const phase = lead.flag ? Number(flags[lead.flag]) : 0
    if (!quests.some(q=>q.标题.includes(lead.title)) && !tasks.has(lead.title)) {
      tasks.set(lead.title,{status:phase===2?'已完成':phase===1?'进行中':'线索',hint:lead.hint})
    }
  }
  return { people:[...people.keys()], associations:people, variants:index.variants, tasks:[...tasks] }
}
