import { spiritLeads } from './atlas-spirit-leads.ts'
import { atlasIndex, listedRoster, landmarksFor, resolvePosition, type Association } from './atlas-lore.ts'
import data from './atlas-places.json' with { type: 'json' }
import spiritData from './atlas-spirit.json' with { type: 'json' }
import type { ZhutianGameState } from './gameState'
import { mortalPeople, spiritPeople } from './atlas-people.ts'

export type AtlasLayer = '凡界' | '灵界' | '水下'
const readPlaces = (rows: (string|number)[][], realm: '凡界'|'灵界') =>
  (rows as [string,string,string,number,number,string][]).map(([region,kind,name,x,y,description]) => ({
    region,kind,name,x,y,description, major: kind === 'R' || kind === 'S',
    layer: (region==='沧渊鲛国' ? '水下' : realm) as AtlasLayer,
  }))
export const places = readPlaces(data,'凡界')
export const spiritPlaces = readPlaces(spiritData,'灵界')
export type Place = typeof places[number]

const standardLandmarks=landmarksFor(places)
export const spiritLandmarks=landmarksFor(spiritPlaces)
const mortalRoster=listedRoster(standardLandmarks,mortalPeople)
const spiritRoster=listedRoster(spiritLandmarks,spiritPeople)
export function locate(state: ZhutianGameState, landmarks=standardLandmarks) {
  const w = state.世界定位
  if (w.当前界域 !== (landmarks.has('颛顼大陆') ? '灵界' : '凡界')) return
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

export function atlasLeads(state:ZhutianGameState, spirit:boolean):Lead[] {
  if (spirit) return spiritLeads
  const sect=state.用户面板.所属势力
  const rules=[...leads]
  const home=sect && resolvePosition([sect],standardLandmarks)
  if (home && !home.major) rules.push({uid:18,sites:[home.name],title:'真传序列夺位战',flag:'event_yuanying_comp_state',hint:'初入元婴，宗门演武钟响。参加真传序列大比，争夺核心洞府与神通传承。'})
  return rules
}

export function indexAtlas(state:ZhutianGameState, flags:Record<string,unknown>, spirit=false) {
  return {...atlasIndex(spirit?spiritRoster:mortalRoster,state,flags),active:atlasLeads(state,spirit)}
}

export function atlasDetails(place: Place, state: ZhutianGameState, flags: Record<string,unknown>, index=indexAtlas(state,flags,place.layer!=='凡界')) {
  const {landmarks,byPerson,active}=index
  const here = locate(state,landmarks)
  const nearby = (p: Place) => p === place || (place.kind === 'R' && place.name === p.region)
    || (place.name==='钧天溟海域' && p.layer==='水下')
    || (place.kind==='S' && p.region==='四海' && p.name.startsWith(place.name))
  const sites = (place.layer==='凡界' ? places : spiritPlaces).filter(nearby)
  const otherLandmarks = place.layer==='凡界' ? spiritLandmarks : standardLandmarks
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
      if (otherLandmarks.has(key)) {
        const realm=route.includes('凡界')!==route.includes('灵界')
          ? (route.includes('凡界')?'凡界':'灵界') : state.世界定位.当前界域
        if (realm!==(place.layer==='凡界'?'凡界':'灵界')) continue
      }
      return true
    }
    // A named destination takes precedence over a contact's usual residence.
    if (place.layer==='凡界' || namedSite || route.includes('凡界') || [...otherLandmarks.keys()].some(key=>route.includes(key))) return false
    return localContacts.some(name=>route.includes(name))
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
