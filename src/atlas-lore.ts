import { immortalAliases } from './atlas-immortal.ts'
import { demonAliases } from './atlas-demon.ts'
import type { ZhutianGameState } from './gameState'
import type { Place } from './atlas'
import { aliases as sharedAliases } from './sillytavern/character-aliases.ts'
import { mainAtlasNames, mortalSubsites, spiritSubsites, type SitePeople } from './atlas-people.ts'
import { mortalNames } from './codex.ts'

type Source = '在场' | '存档' | '人物志' | '区域关联' | '事件'
export type Association = { place: Place; source: Source }
export type AtlasIndex = {
  byPerson: Map<string, Association[]>
  taskContacts: Map<string, Association[]>
  variants: Map<string, string>
  landmarks: Map<string, Place>
}

const alternatives: Record<string,string> = {
  ...mortalSubsites,
  中州:'中州神陆',东荒:'东荒妖域',南疆西星:'西星山村',大雍:'天启城',北源:'北原',
  王家:'北原王家',北境主城:'凛极神垣',天家祖宅:'凛极神垣',天家:'凛极神垣',归墟:'归墟魔渊',
  百花谷:'合欢宗',红尘万丈楼:'合欢宗',
  龙门大典:'登仙台',张家:'张家城',绝壁之渊:'西星山村',
  张家商队:'张家城',万尸葬仙渊:'阴罗宗',万尸渊:'阴罗宗',深渊漩涡:'深渊龙宫',
  九龙拉棺:'九龙葬仙陵',紫禁城:'天启城',倒悬龙阁:'龙眼据点',白虎圣地:'白虎都城',
}
const spiritAliases: Record<string,string> = {
  ...spiritSubsites,
  颛顼:'颛顼大陆',皦辟:'皦辟大陆',皞荼:'皞荼大陆',南皋:'南皋大陆',钧天溟:'钧天溟海域',
  永霜死庭:'永霜死廷',紫极山:'紫霄仙府',云梦仙山:'玲珑绣阁',玉清山:'玉清道宫',云渺迷林:'神农谷',
  大夏皇朝:'斟鄩城',大夏皇都:'斟鄩城',洛水星渊:'帝丘城',
  青丘国:'涂山王庭',九霄天顶:'迦楼罗天',
  后山剑坟:'葬剑峰',归墟海崖:'归墟玄崖',龟龙真灵古墓:'归墟玄崖',先天风眼:'归风渊',
  镇煞渊:'伏魔井',雾隐桃源:'栖桃村',烛阴祖殿:'断流时光隙',血枫枯林:'幽冥血枫谷',
  朝海白玉阶:'潮汐皇城·海上',泣月洗髓池:'潮汐皇城',暗潮市:'千帆蜃市城',
  九渊淬雷海坛:'怒涛蛟渊城',血骨演武渊:'怒涛蛟渊城',寂海试炼窟:'镇渊寒溟城',
  巨贝造舟坞:'天绡织梦城',蜃珠鉴器阁:'天绡织梦城',迷雾蜃镜海:'幻音歌魅城',
  听潮密阁:'幻音歌魅城',净魂碧潭:'泣珠丹华城',玉泪丹阁:'泣珠丹华城',
  飞灵圣盟:'天鹏圣城',雷鸣高原:'紫霄雷城',太古地渊:'冥翎渊',
  沧渊鲛国:'潮汐皇城',潮汐皇城上城:'潮汐皇城·海上',潮汐皇城海上:'潮汐皇城·海上',
}

export function atlasRealm(landmarks:Map<string,Place>) {
  const layer=landmarks.values().next().value?.layer
  return layer==='水下' ? '灵界' : layer ?? '凡界'
}

export function landmarksFor(places:Place[]) {
  const sites=new Map(places.map(p=>[p.name,p]))
  const names={凡界:alternatives,灵界:spiritAliases,魔界:demonAliases,仙界:immortalAliases}
  for (const [alias,name] of Object.entries(names[atlasRealm(sites)])) {
    const p=sites.get(name)
    if(p) sites.set(alias,p)
  }
  return sites
}
// Old saves and books still put these locations under 中州. Never fall back
// to that region for an immortal site. People can still have mortal ties.
export const outsideMortalMap = (location:string) => /^(灵界|冥界|魔界|仙界)|天庭|监天塔|大爱盟/.test(location)

function outside(location:string,realm:ReturnType<typeof atlasRealm>) {
  if(realm==='凡界') return outsideMortalMap(location)
  const prefix=location.match(/^(凡界|灵界|冥界|魔界|仙界)/)?.[0]
  return !!prefix && prefix!==realm
}

function findSite(text:string, landmarks:Map<string,Place>, major:boolean) {
  // A short inner hall can follow a longer parent name, e.g. 天庭洞天·监天塔.
  if (!major && atlasRealm(landmarks)==='仙界') {
    for (const part of text.split(/[·/－—>＞→|｜,，：:、\s]+/).reverse()) {
      const site=landmarks.get(part)
      if (site && !site.major) return site
    }
  }
  let found:Place|undefined, length=0
  for (const [key,p] of landmarks) {
    if (major===p.major && key.length>length && text.includes(key)) {
      found=p
      length=key.length
    }
  }
  return found
}

export function resolvePosition(parts:string[], landmarks:Map<string,Place>) {
  const realm=atlasRealm(landmarks)
  if (parts.some(p=>outside(p,realm))) return
  for (const major of [false,true]) for (const part of parts) {
    const match=findSite(part,landmarks,major)
    if (match) return match
  }
}

export type Roster = {
  visible?: ReadonlySet<string>
  landmarks: Map<string,Place>
  links: [site:string, name:string, source:Source, fallback?:'domain'][]
  known: Iterable<string>
  aliases?: Map<string,string>
}

export function listedRoster(landmarks:Map<string,Place>, people:Record<string,SitePeople>):Roster {
  const links:Roster['links']=[]
  for (const [site,group] of Object.entries(people)) {
    for (const source of ['人物志','区域关联','事件'] as const) {
      for (const name of group[source] ?? []) links.push([site,name,source])
    }
  }
  const listed=new Set(links.map(([,name])=>name))
  const aliases=new Map(Object.entries(sharedAliases).filter(([key,name])=>!key.startsWith('新') && listed.has(name)))
  return {landmarks,links,aliases,visible:mainAtlasNames,known:Object.keys(sharedAliases).filter(n=>n.startsWith('新'))}
}

export function atlasIndex(roster:Roster, state:ZhutianGameState, flags:Record<string,unknown>): AtlasIndex {
  const {landmarks,known,aliases}=roster
  const realm=atlasRealm(landmarks)
  type Fallback = 'domain' | 'region'
  const candidates:{name:string;place:Place;source:Source;fallback?:Fallback}[]=[]
  const alias=(raw:string)=>{
    const name=raw.trim()
    if(name.startsWith('新')) return name
    return aliases?.get(name) ?? (Object.hasOwn(sharedAliases,name) ? sharedAliases[name] : name)
  }
  const add=(site:string, raw:string, source:Source, fallback?:Fallback)=>{
    const place=landmarks.get(site)
    const name=alias(raw)
    // 苏青檀 belongs to 灵界. Mortal legends and legacy event bindings do not place her here.
    if(realm==='凡界' && (name==='苏青檀' || name==='新苏青檀')) return
    if (!place || !name || name==='无' || name==='四大仙僵' || landmarks.has(name)) return
    candidates.push({name,place,source,fallback})
  }

  const regional=new Map<string,string>()
  const w=state.世界定位
  if (w.当前界域===realm) {
    const parts=[w.当前场景,w.当前区域,w.当前大域]
    const here=resolvePosition(parts,landmarks)
    if(here) for(const person of state.在场人物) add(here.name,person.姓名,'在场')
    for(const person of w.区域人物) {
      if (outside(person.当前位置,realm)) continue
      const site=findSite(person.当前位置,landmarks,false) ?? findSite(person.当前位置,landmarks,true)
      if(site) add(site.name,person.姓名,'存档')
      else if(here) regional.set(person.姓名,here.region)
    }
  }

  for (const link of roster.links) add(...link)
  for(const [name,region] of regional) add(region,name,'存档','region')

  // Resolve paired names before ranking locations, even if the 新 form appeared first.
  const identities=new Set([...known].map(alias))
  // A save or story branch may contain only the 新 spelling of a roster character.
  for(const name of mortalNames) identities.add(name)
  for(const {name} of candidates) identities.add(name)
  const variants=new Map<string,string>()
  for(const name of identities) {
    if(name.startsWith('新') && identities.has(name.slice(1))) variants.set(name.slice(1),name)
  }
  const taskContacts=new Map<string,Association[]>()
  const deceased=new Set(Object.entries(flags)
    .filter(([key,value])=>key.endsWith('_死亡') && String(value)==='true')
    .map(([key])=>alias(key.slice(0,-'_死亡'.length))))
  const dead=(name:string)=>deceased.has(name)
  for(const {name:raw,place,source,fallback} of candidates) {
    const name=raw.startsWith('新') && identities.has(raw.slice(1)) ? raw.slice(1) : raw
    const variant=variants.get(name)
    if(source!=='在场' && (dead(name) || (variant && dead(variant)))) continue
    const links=taskContacts.get(name) ?? []
    if(fallback==='domain' && links.length) continue
    if(fallback==='region' && links.some(x=>x.place.region===place.name)) continue
    if(links.some(x=>x.place===place || x.source==='在场' || x.source==='存档')) continue
    links.push({place,source})
    taskContacts.set(name,links)
  }
  // 地点卡和寻人共用主要人物名单。只写了配角姓名的任务仍需按完整名单定位。
  const {visible}=roster
  const byPerson=visible ? new Map([...taskContacts].filter(([name])=>visible.has(name))) : taskContacts
  return {byPerson,taskContacts,landmarks,variants}
}
