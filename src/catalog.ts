import type { Variables } from './sillytavern/chat'
import { formulaText } from './formulas.ts'
import formulas from './card/recipes.json' with { type:'json' }
import { pillNotes } from './pill.ts'
import mortalCollections from './card/mortal-collections.json' with { type:'json' }
import spiritCollections from './card/spirit-collections.json' with { type:'json' }
import demonCollections from './card/demon-collections.json' with { type:'json' }
import immortalCollections from './card/immortal-collections.json' with { type:'json' }
import immortalFormulas from './card/immortal-recipes.json' with { type:'json' }
import spiritFormulas from './card/spirit-recipes.json' with { type:'json' }

export const realms = ['凡界','灵界','仙界','魔界'] as const
export type Realm = typeof realms[number]
export const sections = ['灵兽','灵药鉴赏','法器鉴赏','功法鉴赏'] as const
export type Section = typeof sections[number]
export type Category = '男性' | '女性' | '人物待考' | Section
export const medicineTypes = ['药草','丹药'] as const
export type MedicineType = typeof medicineTypes[number]
export type Discovery = { realm:Realm; kind:Section; name:string; source:string; first:string; grade:string; detail:string; medicine?:MedicineType }
type Fields = Record<string,unknown>
const obj = (v:unknown):Fields => v && typeof v==='object' && !Array.isArray(v) ? v as Fields : {}
const text = (v:unknown) => typeof v==='string' ? v.trim() : ''
export const isRealm = (v:unknown):v is Realm => realms.some(r=>r===v)
export const isOpenRealm = isRealm
const herbs = new Set(formulas.flatMap(r=>Object.keys(r.药材)))
const pills = new Set(formulas.map(r=>r.丹药.名称))
// Years and quantities belong in the recipe, not in the ingredient's catalogue key.
const materialName = (s:string)=>s.replace(/[（(](?:千年|万年|十万年|半截|一枚|一瓣|一缕|一丝)[)）]$/u,'').trim()
const spiritHerbs = new Set(spiritFormulas.flatMap(f=>f.丹方.map(materialName)))
const spiritPills = new Set(spiritFormulas.map(f=>f.名称))
const immortalHerbs = new Set(immortalFormulas.flatMap(f=>f.丹方.map(materialName)))
const immortalPills = new Set([...immortalFormulas.map(f=>f.名称),'九转仙丹','玉髓清心露'])
export function medicineType({name,item}:{name:string;item?:Discovery}):MedicineType {
  if(Object.hasOwn(demonCollections.灵药鉴赏,name)) return name==='墨兰清心茗' ? '丹药' : '药草'
  if(herbs.has(name)||spiritHerbs.has(name)||immortalHerbs.has(name)) return '药草'
  if(pills.has(name)||spiritPills.has(name)||immortalPills.has(name)||name==='翠羽养颜露') return '丹药'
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
    ['应龙神兽','应龙'],['龙尊','应龙'],
    ['踏霞','驺吾'],['五彩神兽·驺吾','驺吾'],['驺吾·踏霞','驺吾'],
    ['背生骨刺的百足魔蜈','百足魔蜈'],['双翼太古独角驼兽','太古独角驼兽'],['雪白双翼太古独角驼兽','太古独角驼兽'],
    ['尸祖犼','犼'],['上古尸祖犼','犼'],['望天吼','犼'],['瑞兽白鹿','白鹿'],
    ['沧溟玄蛟（雄）','沧溟玄蛟'],['赤霄雷蛟（雌）','赤霄雷蛟'],
  ]),
  法器鉴赏:new Map([
    ['射日神弓','盘龙雕纹射日神弓'],['龙吞口重刃','玄黑龙吞口重刃'],
    ['玉浮尘','玉拂尘'],['问霜','镇尘·忘霜'],['忘霜','镇尘·忘霜'],
    ['北方黑驰衮角荡魔雄剑','北方黑驰衮角断魔雄剑'],
    ['无字天书（参透并化用他人功法招式）','无字天书'],['傲雪剑','傲雪'],['青藤镯','本命青藤镯'],
    ['浮屠塔宝匣','浮屠塔玉匣'],['阿鼻剑','阿鼻'],['元屠剑','元屠'],
  ]),
  功法鉴赏:new Map([
    ['诅咒·死之眼','死之眼'],['万籁血棘·归寂领域','万籁血棘'],['七重绯舞·穿心溯魂','七重绯舞'],
    ['血冕镇狱·终焉圣裁','血冕镇狱'],['血月刈魂·无视护体','血月刈魂'],['魇夜囚笼·影界封锁','魇夜囚笼'],
    ['烬夜天罚·终焉落日','烬夜天罚'],
    ['明心见性诀','明心见性决'],['大罗天罡锻体诀','大罗天罡锻体绝'],
    ['嗜阴诀','嗜阴决'],['逆乱斩诀','逆乱·十三斩诀'],
  ]),
}
export function catalogName(kind:Section,label:string) {
  const name=itemName(label)
  if(kind==='灵药鉴赏' && (spiritHerbs.has(materialName(name)) || immortalHerbs.has(materialName(name)) || Object.hasOwn(demonCollections.灵药鉴赏,materialName(name)))) return materialName(name)
  return aliases[kind]?.get(name.replaceAll('(','（').replaceAll(')','）').replace(/\s*·\s*/gu,'·'))??name
}
// 入侵时可在灵界取得魔界藏品。保留实际初遇地点，只在所属卷归档一次。
export function collectionRealm(kind:Section,name:string,firstRealm:Realm):Realm {
  if(Object.hasOwn(demonCollections[kind],name)) return '魔界'
  if(immortalOnly[kind].has(name)) return '仙界'
  return firstRealm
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

const gearType=/法器|法宝|灵宝|古宝|秘宝|神器|凡器|圣器|仙器|真宝|符宝|武器|防具|装备|兵器|宝器|灵器|玄天之宝|魔器|魔宝|魔甲/
const artType=/功法|心法|魔功|神功|根本大法/
const skillType=/神通|技能|技艺|百艺|招式|剑招|绝招|必杀|战技|技法|术法|法术|秘术|禁术|阵法|遁法|身法|剑意|领域|诅咒/
// 旧档可能把同一招式同时放在神通、功法和持有物品中。保留退档名称以识别这些副本。
const retiredArts=new Set([
  '心剑无痕','星光剑意','皓月剑意','烈阳剑意','无情剑意','不易之剑','天心一剑','逆乱·十三斩诀','伯阳丹鼎术','因果视界',
  '圣言·定弦','圣言·安息','神域·静谧星夜','最终乐章','皇家剑法·惊鸿','虚空造物','净心经','万法之瞳','永夜冥土',
  '乱古秘术','前字秘','帝血禁术','阴魂御','血魂禁灭术','千木草纲','万毒归元','本命丹心','夺天造化','神农领域',
  '明心见性决','天星寻龙术','灵虫术','灵息共鸣','万灵战身','帝凤和鸣古法','镇魂锁·心奴印','安魂曲','痴情咒',
  '万澜归海大阵','老君丹鼎术','天书洛图','天风缩地诀','千风听息术','逆风斩界','都天神霄引雷诀','紫雷淬丹经',
  '移星换劫术','万木归灵调和术','洛书玄甲衍天术','画皮温膳诀','玄武镇海剑诀','九霄紫电剑','紫微三十六天阵图',
  '海妖九重天音','织绡泣珠秘录','青萍九转步','太虚裂空刃','九霄黑风煞','青鸾九霄凤鸣曲',
  '死之眼','蚀星黑炎','重力崩塌领域','无声血幕','绯宴一梦','血髓化形','万籁血棘','七重绯舞','血冕镇狱',
  '黑沙遁影','血月刈魂','魇夜囚笼','烬夜天罚','枕兰梦引','欲壑沉渊','冰心断念','幻梦造相','幻毒侵染','幻身匿迹',
])
function itemType(data:Fields) {
  return [data.类型,data.分类,data.子类].map(text).join(' ')
}
export function isCodexItem(entry:Pick<Discovery,'kind'|'source'|'name'>, legacyBag=false) {
  if(entry.kind!=='功法鉴赏') return true
  const name=catalogName(entry.kind,entry.name).replace(/\s*·\s*/gu,'·')
  if(!name || ignored.test(name) || retiredArts.has(name) || skillType.test(name)
    || /(?:大阵|阵图|炼丹术|炼器术|制符术|步法|第[一二三四五六七八九十\d]+式)$/u.test(name)) return false
  if(entry.source==='主修功法' || entry.source==='辅修功法') return true
  // 旧储物栏缓存没有物品类型。历史楼层会重新核验类型，孤立缓存只保留有明确依据的功法。
  return entry.source==='储物栏' && (!legacyBag || knownArts.has(name) || /(?:功法|心法|魔功|神功|真经)$/.test(name))
}
const herbType=/药草|草药|药材|灵草|灵药|灵植|丹药|灵丹|仙草|仙药|仙丹|仙果|灵果|魔草|魔药|魔果|魔丹/
export const isUndead = (beast:{类型:string;介绍:string}) =>
  /仙僵|僵尸|尸傀|炼尸|傀儡/.test(beast.类型) || /仙僵|僵尸仙|神魂尸傀/.test(beast.介绍)

export function observeItems(found:Map<string,Discovery>, variables:Variables, people:Set<string>) {
  const {state,cardData}=variables
  const {当前界域:realm,当前场景:first}=state.世界定位
  const player=state.用户面板
  if(!isOpenRealm(realm)) return
  const origin=realm
  function add(kind:Section, source:string, label:string, data:Fields={}, medicine?:MedicineType) {
    const name=catalogName(kind,label)
    if(!name || ignored.test(name) || Number(data.数量??1)<=0 || (kind==='灵兽' && people.has(name))) return
    if(kind==='功法鉴赏' && (!isCodexItem({kind,source,name}) || skillType.test(itemType(data)))) return
    const key=itemKey({kind,name})
    const previous=found.get(key)
    const grade=text(data.品阶)||text(data.品级)||text(data.境界)
    const detail=[...new Set([...descriptionKeys,'器灵','必杀技','神通'].map(k=>{
      const v=Array.isArray(data[k]) ? data[k].map(text).filter(Boolean).join('、') : text(data[k])
      return !v || v==='无' ? '' : ['器灵','必杀技','神通'].includes(k) ? k+' · '+v : v
    }).filter(Boolean))].join('\n')
    found.set(key,{kind,name,realm:collectionRealm(kind,name,previous?.realm??origin),source:previous?.source??source,first:previous?.first??first,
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
    if(listed(origin,'灵兽',label)) add('灵兽','在场人物',label)
  }
  if(!player) return
  const raw=obj(cardData?.用户面板)
  const held=rows(raw.持有物品)
  // 背包投影可能丢失子类，按原物品核对，避免把同一技能又当功法收录。
  const heldSkills=new Set(held.filter(row=>skillType.test(itemType(row.data))).map(row=>catalogName('功法鉴赏',row.name)))
  function inventory(name:string,data:Fields, fallback='') {
    const type=itemType(data)+' '+fallback
    const skill=heldSkills.has(catalogName('功法鉴赏',name))
    if(herbType.test(type)||listed(origin,'灵药鉴赏',name)) {
      const medicine=/丹药|灵丹|仙丹|魔丹/.test(type) ? '丹药' : /药草|草药|药材|灵草|灵植|仙草|仙果|灵果|魔草|魔果/.test(type) ? '药草' : undefined
      add('灵药鉴赏','储物栏',name,data,medicine)
    }
    else if(!skill && artType.test(type)) add('功法鉴赏','储物栏',name,data)
    else if(gearType.test(type)||listed(origin,'法器鉴赏',name)) add('法器鉴赏','储物栏',name,data)
    else if(!skill && listed(origin,'功法鉴赏',name)) add('功法鉴赏','储物栏',name,data)
  }
  for(const {name,data} of held) inventory(name,data)
  const bag=player.背包
  for(const p of bag?.丹药??[]) inventory(p.名称,p,'丹药')
  for(const p of [...bag?.材料??[],...bag?.红尘杂物??[]]) inventory(p.名称,p)
  for(const p of bag?.未装备法宝??[]) add('法器鉴赏','未装备法宝',p.名称,p)
  const gear=obj(raw.法宝), arts=obj(raw.功法)
  function register(kind:Section, source:string, projected:string[], native:unknown) {
    const originals='名称' in obj(native) ? [{name:text(obj(native).名称),data:obj(native)}] : rows(native)
    for(const name of projected) {
      if(source==='装备栏' && typeof obj(native)[name]==='string') continue
      if(kind==='功法鉴赏' && originals.some(row=>row.name===name)) continue
      add(kind,source,name)
    }
    for(const {name,data} of originals) {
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
}

const seeds:Partial<Record<Realm,Partial<Record<Section,string[]>>>> = {
  凡界:{
    灵药鉴赏:[...herbs,...pills],
    灵兽:Object.keys(mortalCollections.灵兽),
    法器鉴赏:['勿忘剑','明秀剑','魂幡','金纹红玉棺椁','银花玉坠','霜月白绫','万魂幡',...Object.keys(mortalCollections.法器鉴赏)],
    功法鉴赏:['天命蚕丝','九幽玄天神功','归息篇',...Object.keys(mortalCollections.功法鉴赏)],
  },
  灵界:{
    灵兽:Object.keys(spiritCollections.灵兽),
    灵药鉴赏:[...new Set([...spiritHerbs,...spiritPills,...Object.keys(spiritCollections.灵药鉴赏)])],
    法器鉴赏:['井中月','紫霄浮尘','紫莲玉佩',...Object.keys(spiritCollections.法器鉴赏)],
    功法鉴赏:['太清大黄庭','太和天罡符箓',...Object.keys(spiritCollections.功法鉴赏)],
  },
  仙界:{
    灵兽:Object.keys(immortalCollections.灵兽),
    灵药鉴赏:[...new Set([...immortalHerbs,...immortalPills,...Object.keys(immortalCollections.灵药鉴赏)])],
    法器鉴赏:Object.keys(immortalCollections.法器鉴赏),
    功法鉴赏:Object.keys(immortalCollections.功法鉴赏),
  },
  魔界:{
    灵兽:Object.keys(demonCollections.灵兽),
    灵药鉴赏:Object.keys(demonCollections.灵药鉴赏),
    法器鉴赏:Object.keys(demonCollections.法器鉴赏),
    功法鉴赏:Object.keys(demonCollections.功法鉴赏),
  },
}
const knownArts=new Set(realms.flatMap(realm=>seeds[realm]?.功法鉴赏??[]))

// Shared materials stay in the realm where they were first found.
const immortalOnly=Object.fromEntries(sections.map(kind=>[kind,new Set(seeds.仙界?.[kind]?.filter(name=>
  name!=='仙鹤' && !realms.some(r=>r!=='仙界' && seeds[r]?.[kind]?.includes(name))))])) as Record<Section,Set<string>>
function listed(realm:Realm,kind:Section,name:string) {
  const key=catalogName(kind,name)
  return seeds[realm]?.[kind]?.includes(key) || immortalOnly[kind].has(key) || (realm==='灵界' && Object.hasOwn(demonCollections[kind],key))
}

const treasureNotes:Record<string,string>={
  ...spiritCollections.法器鉴赏,
  ...mortalCollections.法器鉴赏,
  勿忘剑:'与天剑山渊源深厚的古剑，剑中居着一位名唤勿忘的器灵。山中旧剑多得是，有的因主人得名，有的以剑招传世。偏是这一柄，叫人念出剑名时，也像在唤一个人的名字。若有幸得见剑灵，倒可以亲口问问她，当年天剑山上还有哪些事不该忘却。',
  明秀剑:'明秀剑的灵火平时伏在剑上，剑势一起，火光便沿着刃口次第亮开。旁人眼里只见剑锋过处拖出一线流焰，握剑之人却能觉出另一番动静。灵力正随出剑而消耗，掌中又有一缕温热传回，替执剑者补上些许灵力。',
  魂幡:'万古养尸一脉传下的古宝。幡杆取自漆黑阴木，幡面以暗紫魂丝密密织成。背光望去，丝缕之间隐约浮着一张张面孔。待执幡人一抖手腕，万鬼齐声应召，阴魂便循着幡尖所指奔涌而出，缠住敌手撕咬其神魂。\n\n魂幡以收摄生魂壮大自身。传承中记载，幡内所聚人魂满十万之数，便可蜕为仿通天灵宝「万魂幡」。若再集齐十杆万魂幡合炼，方有望炼成通天灵宝「荡魂殿」。届时十幡展开，鬼城凌空，万千阴魂可自城门倾巢而出。',
  金纹红玉棺椁:'整块太古红玉掏空雕成的棺椁。玉色深得近乎凝血，掌心贴上去却有一股暖意。细如游丝的金色镇文从棺盖一路延伸到棺身，合盖时道道相接，将棺中沉眠之人的因果一并镇住。\n\n棺内安放着尚未长成的仙僵幽蘅。养尸之人须每日以自身精血供养，借红玉温养其躯壳。此宝虽列通天灵宝之品，威能尽在这一方棺中，临阵既不能御敌，也不能替背棺人挡下一击。',
  银花玉坠:'降尘贴身佩戴的玉坠，玉面上缀着一朵银花。坠子藏在衣襟深处，行走时极少露面，却一刻也疏忽不得。降尘体内的本源一旦失去约束，性情便会渐趋暴戾。将此玉贴身佩好，正是为了压住本源的躁动，免遭反噬。',
  霜月白绫:'涵妭所使的一段白绫，展开时轻软似月色落在水上，随风便能贴上对手的衣袖。待绫角绕过腕间，层层白绫便缠合如锁。被缚之人纵然一时还使得上力，也须尽早挣脱，缠在身上的每一寸白绫，都在汲取他的血肉。',
  万魂幡:'阴罗殿一脉的万魂幡长年受阴煞温养，幡中气机与锁魂狱深处积聚的阴煞相连。世间另有一条炼成同名宝幡的路。依万古养尸一脉的法门，须以魂幡收足十万人魂，方可使其进阶为仿通天灵宝。再聚齐十杆，便可着手炼制荡魂殿。',
  井中月:'李穆魁的本命神兵，剑柄以玄晶制成，剑身霜白，唯有刃边浮着一线幽蓝。剑势展开，重重剑影便如井中月色，水纹稍动，一轮明月霎时碎成千百片。若循着最亮的一道剑光去挡，原先几乎淡得看不见的那一影，或许才是真正的剑锋。',
  紫莲玉佩:'与紫霄浮尘一同随身携带的护身法宝。佩上莲瓣层层向内收拢，花心处的紫色最深，外缘迎着光看，几乎通透。临阵之际，一柄浮尘要在身前挥洒，凌空成符，化丝为剑。这一朵玉莲却始终静静贴在衣下，护着施术之人。',
  紫霄浮尘:'太和山一脉传下的上品通天灵宝。静置时尘丝柔顺，垂过手腕，起手一挥，便能看出这一束细丝的不同寻常。尘丝随着腕势舒展，在半空绷直，化成道道剑锋。远望只见一柄浮尘拂过，近前才知眼前尽是剑刃。',
  ...demonCollections.法器鉴赏,
  ...immortalCollections.法器鉴赏,
}
const notes:Record<string,string>={
  天命蚕丝:'玲珑绣阁以蚕丝编织命线的秘法，残留的丝线亦可隔空传音。',
  九幽玄天神功:'一门与仙僵渊源极深的功法。修至第八层，可截取本源炼化仙僵。',
  归息篇:'一门吐纳功法，讲求以一息对百息，在呼吸之间调匀气机，积累修为。',
  太清大黄庭:'太和山镇派大法。修习者在气海中温养黄庭内景，以天地清气与北冥真水凝炼真气。',
  太和天罡符箓:'太和山秘传符法。以先天道炁为墨，挥尘凌空成符。',
}
const descriptionKeys = ['法宝介绍','介绍','描述','作用','效用','特效','特效简述','效果']
function fieldValues(sources: Fields[], fields: string[]) {
  return sources.flatMap(data => fields.map(field => {
    const v = data[field]
    return Array.isArray(v) ? v.map(text).filter(Boolean).join('、') : text(v)
  })).filter(v => v && !/^(无|暂无|未知|未定|暂无详细记载。?)$/.test(v))
}
export function itemDescription(...sources: Fields[]) {
  return [...new Set(fieldValues(sources, descriptionKeys))].join('\n')
}

export function treasureLore(name: string) {
  const key = catalogName('法器鉴赏', name)
  return Object.hasOwn(treasureNotes, key) ? treasureNotes[key] : ''
}

type TreasureRow = [category: '本命法宝', name: string, description: string, grade: string, spirit: string, skill: string]

// 只在展示时合并。持有物品和本命栏分别参与结算，不能再往存档里加一件。
export function bondedTreasureRow(name: string, raw?: Fields): TreasureRow | undefined {
  if (!name) return
  const key = catalogName('法器鉴赏', name)
  if (!key || ignored.test(key)) return
  const player = obj(raw?.用户面板), gear = obj(player.法宝)
  const matching = [...rows(player.持有物品), ...rows(gear.未装备法宝)]
    .filter(row => Number(row.data.数量 ?? 1) > 0 && catalogName('法器鉴赏', row.name) === key)
  const sources = [obj(gear.本命法宝), ...matching.map(row => row.data)]
  const first = (...fields: string[]) => fieldValues(sources, fields)[0] || ''
  const grade = first('品阶','品级') || (key === '北方黑驰衮角断魔雄剑' ? '玄天之宝'
    : key === '魂幡' ? '古宝(可进化)' : !raw && key === '寒铁长剑' ? '下品法器' : '未定')
  return ['本命法宝', name, itemDescription(...sources), grade, first('器灵'), first('必杀技')]
}

export function introduction(item:Discovery) {
  const formula=formulas.find(f=>f.丹药.名称===item.name)
  const uses=formulas.filter(f=>Object.hasOwn(f.药材,item.name)).map(f=>f.丹药.名称)
  const detail=item.detail.trim()
  if(item.realm!=='凡界') {
    const entries:Record<string,string>={魔界:demonCollections,仙界:immortalCollections,灵界:spiritCollections}[item.realm][item.kind]
    const lines=Object.hasOwn(entries,item.name) ? [entries[item.name]] : []
    if(item.realm!=='魔界' && item.kind==='灵药鉴赏') {
      const formulasForRealm=item.realm==='仙界' ? immortalFormulas : spiritFormulas
      const recipe=formulasForRealm.find(f=>f.名称===item.name)
      if(recipe) lines.push(recipe.分类,recipe.适用境界 ? '适用境界 · '+recipe.适用境界 : '',
        '功效 · '+recipe.功效,'丹方 · '+formulaText(item.name,recipe.丹方))
      const recipes=formulasForRealm.filter(f=>f.丹方.some(m=>materialName(m)===item.name))
      if(recipes.length) lines.push('可入药，炼制'+recipes.map(f=>f.名称).join('、')+'。')
    }
    const lore=lines.filter(Boolean).join('\n')
    if(lore) return detail && !lore.includes(detail) ? lore+'\n'+detail : lore
  }
  if(item.kind==='法器鉴赏') {
    const lore=treasureLore(item.name)
    if(lore) return detail && !lore.includes(detail) ? lore+'\n'+detail : lore
  }
  if(item.kind==='灵药鉴赏' && formula) {
    const pill=formula.丹药
    const lines=[formula.分类,pill.适用境界 && '适用境界 · '+pill.适用境界,pill.定位 && '定位 · '+pill.定位,
      '功效 · '+pill.作用,...pillNotes(pill),'丹方 · '+formulaText(item.name,Object.keys(formula.药材))].filter(Boolean)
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
  const items=all.filter(e=>e.kind===kind && isCodexItem(e))
  const owned=items.filter(e=>e.realm===realm).map(item=>({name:item.name,item}))
  const locked=(seeds[realm]?.[kind]??[]).filter(name=>!items.some(e=>e.name===name)).map(name=>({name,item:undefined}))
  return [...owned,...locked]
}
