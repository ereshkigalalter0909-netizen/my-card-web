import type { Variables } from './sillytavern/chat'
import formulas from './card/recipes.json' with { type:'json' }
import { pillNotes } from './pill.ts'
import mortalCollections from './card/mortal-collections.json' with { type:'json' }

export const realms = ['凡界','灵界','仙界','魔界'] as const
export type Realm = typeof realms[number]
export const sections = ['灵兽','灵药鉴赏','法器鉴赏','功法鉴赏'] as const
export type Section = typeof sections[number]
export type Category = '男性' | '女性' | Section
export const medicineTypes = ['药草','丹药'] as const
export type MedicineType = typeof medicineTypes[number]
export type Discovery = { realm:Realm; kind:Section; name:string; source:string; first:string; grade:string; detail:string; medicine?:MedicineType }
type Fields = Record<string,unknown>
const obj = (v:unknown):Fields => v && typeof v==='object' && !Array.isArray(v) ? v as Fields : {}
const text = (v:unknown) => typeof v==='string' ? v.trim() : ''
export const isRealm = (v:unknown):v is Realm => realms.some(r=>r===v)
const herbs = new Set(formulas.flatMap(r=>Object.keys(r.药材)))
const pills = new Set(formulas.map(r=>r.丹药.名称))
export function medicineType({name,item}:{name:string;item?:Discovery}):MedicineType {
  if(herbs.has(name)) return '药草'
  if(pills.has(name)) return '丹药'
  return item?.medicine ?? (/[丹丸散膏汤剂]$/.test(name) ? '丹药' : '药草')
}
const ignored = /^(?:无|暂且无|暂无|未知|空|未装备|未习得|未绑定|未修炼|未选择|无名|无功法|未获得|无本命法宝|无主修功法|null|undefined|\d+)(?:$|[（(])/u

export function validDiscoveries(value:unknown) {
  return Array.isArray(value) && value.every(v => v && isRealm(v.realm) && sections.includes(v.kind)
    && (v.medicine===undefined || medicineTypes.includes(v.medicine))
    && [v.name,v.source,v.first,v.grade,v.detail].every(s=>typeof s==='string'))
}

// A carried item retains its first realm. Moving it between slots does not add a second entry.
export function itemName(name:string) {
  return name.trim().replace(/[（(](?:封印[^）)]*|已装备|已绑定|已认主|已解封|未解封)[）)]$/u,'').trim().replace(/^《(.+)》$/u,'$1').trim()
}
// World events sometimes put the item's effect or the guardian's title in the name field.
const aliases:Partial<Record<Section,Map<string,string>>> = {
  灵兽:new Map([
    ['尸祖犼','犼'],['上古尸祖犼','犼'],['望天吼','犼'],['瑞兽白鹿','白鹿'],
    ['沧溟玄蛟（雄）','沧溟玄蛟'],['赤霄雷蛟（雌）','赤霄雷蛟'],
  ]),
  法器鉴赏:new Map([
    ['北方黑驰衮角荡魔雄剑','北方黑驰衮角断魔雄剑'],
    ['无字天书（参透并化用他人功法招式）','无字天书'],['傲雪剑','傲雪'],['青藤镯','本命青藤镯'],
    ['浮屠塔宝匣','浮屠塔玉匣'],['阿鼻剑','阿鼻'],['元屠剑','元屠'],
  ]),
  功法鉴赏:new Map([
    ['明心见性诀','明心见性决'],['大罗天罡锻体诀','大罗天罡锻体绝'],
    ['嗜阴诀','嗜阴决'],['逆乱斩诀','逆乱·十三斩诀'],
  ]),
}
export function catalogName(kind:Section,label:string) {
  const name=itemName(label)
  return aliases[kind]?.get(name.replaceAll('(','（').replaceAll(')','）'))??name
}
export const itemKey = (entry:Pick<Discovery,'kind'|'name'>) => entry.kind+'·'+catalogName(entry.kind,entry.name)

export function rows(v:unknown) {
  if(typeof v==='string') return [{name:v,data:{} as Fields}]
  return Object.entries(Array.isArray(v)?v:obj(v)).map(([k,val])=>{
    const data=obj(val)
    const name='名称' in data ? text(data.名称) : text(data.姓名)|| (Array.isArray(v)?text(val):k)
    return {name,data}
  })
}

const gearType=/法器|法宝|灵宝|古宝|秘宝|神器|凡器|圣器|仙器|真宝|符宝|武器|防具|装备|兵器|宝器|灵器|玄天之宝/
const artType=/功法|神通|术法|秘笈|秘籍|心法|技法|剑诀|法诀/
const herbType=/药草|草药|药材|灵草|灵药|灵植|丹药|灵丹|仙草|仙药|灵果/
export const isUndead = (beast:{类型:string;介绍:string}) =>
  /仙僵|僵尸|尸傀|炼尸|傀儡/.test(beast.类型) || /仙僵|僵尸仙|神魂尸傀/.test(beast.介绍)

export function observeItems(found:Map<string,Discovery>, variables:Variables, people:Set<string>) {
  const {state,cardData}=variables
  const {当前界域:realm,当前场景:first}=state.世界定位
  const player=state.用户面板
  if(realm!=='凡界') return
  const origin=realm
  function add(kind:Section, source:string, label:string, data:Fields={}, medicine?:MedicineType) {
    const name=catalogName(kind,label)
    if(!name || ignored.test(name) || Number(data.数量??1)<=0 || (kind==='灵兽' && people.has(name))) return
    const key=itemKey({kind,name})
    const previous=found.get(key)
    const grade=text(data.品阶)||text(data.品级)||text(data.境界)
    const detail=[...new Set(['介绍','描述','作用','效用','特效','特效简述','效果','器灵','必杀技','神通'].map(k=>{
      const v=Array.isArray(data[k]) ? data[k].map(text).filter(Boolean).join('、') : text(data[k])
      return !v || v==='无' ? '' : ['器灵','必杀技','神通'].includes(k) ? k+' · '+v : v
    }).filter(Boolean))].join('\n')
    found.set(key,{kind,name,realm:previous?.realm??origin,source:previous?.source??source,first:previous?.first??first,
      medicine:medicine??previous?.medicine,
      grade:grade && grade!=='无' ? grade : previous?.grade??'', detail:detail||previous?.detail||''})
  }
  for(const beast of state.灵兽面板??[]) {
    if(isUndead(beast) || /^(?:本命)?仙僵/.test(beast.名称)) continue
    add('灵兽','灵兽面板',beast.名称,beast)
  }
  // A guardian can be encountered without ever becoming a companion.
  const present = [...state.在场人物.map(p=>p.姓名), ...rows(cardData?.在场人物).map(p=>p.name)]
  for(const label of present) {
    if(listed('灵兽',label)) add('灵兽','在场人物',label)
  }
  if(!player) return
  function inventory(name:string,data:Fields, fallback='') {
    const type=[data.类型,data.分类,data.子类,fallback].map(text).join(' ')
    if(herbType.test(type)||listed('灵药鉴赏',name)) {
      const medicine=/丹药|灵丹/.test(type) ? '丹药' : /药草|草药|药材|灵草|灵植|仙草|灵果/.test(type) ? '药草' : undefined
      add('灵药鉴赏','储物栏',name,data,medicine)
    }
    else if(artType.test(type)) add('功法鉴赏','储物栏',name,data)
    else if(gearType.test(type)||listed('法器鉴赏',name)) add('法器鉴赏','储物栏',name,data)
    else if(listed('功法鉴赏',name)) add('功法鉴赏','储物栏',name,data)
  }
  const raw=obj(cardData?.用户面板)
  for(const {name,data} of rows(raw.持有物品)) inventory(name,data)
  const bag=player.背包
  for(const p of bag?.丹药??[]) inventory(p.名称,p,'丹药')
  for(const p of [...bag?.材料??[],...bag?.红尘杂物??[]]) inventory(p.名称,p)
  for(const p of bag?.未装备法宝??[]) add('法器鉴赏','未装备法宝',p.名称,p)
  const gear=obj(raw.法宝), arts=obj(raw.功法)
  function register(kind:Section, source:string, projected:string[], native:unknown) {
    for(const name of projected) {
      if(source==='装备栏' && typeof obj(native)[name]==='string') continue
      add(kind,source,name)
    }
    if('名称' in obj(native)) add(kind,source,text(obj(native).名称),obj(native))
    else for(const {name,data} of rows(native)) {
      if(source==='装备栏' && typeof obj(native)[name]==='string') add(kind,source,text(obj(native)[name]))
      else add(kind,source,name,data)
    }
  }
  if(player.本命法宝) add('法器鉴赏','本命法宝',player.本命法宝,obj(gear.本命法宝))
  register('法器鉴赏','装备栏',player.装备栏??[],gear.装备栏)
  register('法器鉴赏','辅助法宝',player.辅助法宝??[],gear.辅助法宝)
  register('法器鉴赏','未装备法宝',[],gear.未装备法宝)
  register('功法鉴赏','主修功法',player.主修功法??[],arts.主修功法)
  register('功法鉴赏','辅修功法',player.辅修功法??[],arts.辅修功法)
  register('功法鉴赏','神通',player.神通??[],raw.神通)
  register('功法鉴赏','百艺技艺',player.百艺技艺??[],raw.技艺)
}

const seeds:Partial<Record<Realm,Partial<Record<Section,string[]>>>> = {
  凡界:{
    灵药鉴赏:[...herbs,...pills],
    灵兽:Object.keys(mortalCollections.灵兽),
    法器鉴赏:['勿忘剑','明秀剑','魂幡','金纹红玉棺椁','银花玉坠','霜月白绫','万魂幡',...Object.keys(mortalCollections.法器鉴赏)],
    功法鉴赏:['天命蚕丝','九幽玄天神功','归息篇',...Object.keys(mortalCollections.功法鉴赏)],
  },
  灵界:{灵兽:['穷奇','饕餮','冥海玄龟','空幽烛龙'],法器鉴赏:['井中月','紫霄浮尘','紫莲玉佩'],功法鉴赏:['太清大黄庭','太和天罡符箓']},
  仙界:{灵药鉴赏:['九转仙丹']},
  魔界:{法器鉴赏:['蚀星魔眼巨剑']},
}

function listed(kind:Section,name:string) {
  return seeds.凡界?.[kind]?.includes(catalogName(kind,name))
}

const notes:Record<string,string>={
  勿忘剑:'与天剑山渊源深厚的古剑。剑中藏有器灵，名为勿忘。',
  明秀剑:'剑上灵火随剑势而起，也能为执剑之人补充灵力。',
  魂幡:'万古养尸系统所系的黑幡。幡中积蓄的魂魄会随行历渐增，器灵名为万鬼魂源。',
  金纹红玉棺椁:'太古红玉雕成的棺椁，棺盖与棺身刻有金色镇文。此宝专为温养沉睡的仙僵幽蘅而设。',
  银花玉坠:'贴身佩戴的玉坠，可压制本源，防止反噬。',
  霜月白绫:'轻柔白绫缠合如锁，能汲取被缚者的血肉。',
  万魂幡:'阴罗殿一脉温养的魂幡，与锁魂狱积聚的阴煞相连。',
  井中月:'李穆魁的本命神兵。玄晶为柄，霜白剑身边缘浮着一线幽蓝，重重剑影在虚实间变换。',
  紫莲玉佩:'与紫霄浮尘一同随身携带的护身法宝。',
  紫霄浮尘:'太和山一脉的上品通天灵宝，尘丝可化为剑。',
  蚀星魔眼巨剑:'魔界流传的太古活体魔剑，拥有独立的自我意识。',
  天命蚕丝:'玲珑绣阁以蚕丝编织命线的秘法，残留的丝线亦可隔空传音。',
  九幽玄天神功:'一门与仙僵渊源极深的功法。修至第八层，可截取本源炼化仙僵。',
  太清大黄庭:'太和山镇派大法。修习者在气海中温养黄庭内景，以天地清气与北冥真水凝炼真气。',
  太和天罡符箓:'太和山秘传符法。以先天道炁为墨，挥尘凌空成符。',
  九转仙丹:'仙界罕见的神丹，炼制之法掌握在玄阳真人李伯阳手中。',
}
export function introduction(item:Discovery) {
  const formula=formulas.find(f=>f.丹药.名称===item.name)
  const uses=formulas.filter(f=>Object.hasOwn(f.药材,item.name)).map(f=>f.丹药.名称)
  const detail=item.detail.trim()
  if(item.kind==='灵药鉴赏' && formula) {
    const pill=formula.丹药
    const lines=[formula.分类,pill.适用境界 && '适用境界 · '+pill.适用境界,pill.定位 && '定位 · '+pill.定位,
      '功效 · '+pill.作用,...pillNotes(pill),'丹方 · '+Object.keys(formula.药材).join('、')].filter(Boolean)
    const lore=lines.join('\n')
    return detail && !lore.includes(detail) ? lore+'\n'+detail : lore
  }
  if(item.realm==='凡界' && item.kind!=='灵药鉴赏') {
    const entries:Record<string,string>=mortalCollections[item.kind]
    if(Object.hasOwn(entries,item.name)) {
      const lore=entries[item.name]
      return detail && !lore.includes(detail) ? lore+'\n'+detail : lore
    }
  }
  if(uses.length) return [detail,'可入药，炼制'+uses.join('、')+'。'].filter(Boolean).join('\n')
  const note=notes[item.name] || formula?.丹药.作用
  if(note && detail && /^(器灵|必杀技|神通) · /.test(detail)) return note+'\n'+detail
  return detail || note || '此卷尚无详细记载。'
}

export function collectionList(all:Discovery[], realm:Realm, kind:Section) {
  const items=all.filter(e=>e.kind===kind)
  const owned=items.filter(e=>e.realm===realm).map(item=>({name:item.name,item}))
  const locked=(seeds[realm]?.[kind]??[]).filter(name=>!items.some(e=>e.name===name)).map(name=>({name,item:undefined}))
  return [...owned,...locked]
}
