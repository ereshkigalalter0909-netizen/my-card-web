import roster from './card/mortal-codex.json' with {type:'json'}
import additional from './card/realm-codex.json' with {type:'json'}
import { demonTitles } from './atlas-demon.ts'
import immortal from './card/immortal-codex.json' with {type:'json'}
import spirit from './card/spirit-codex.json' with {type:'json'}
import { aliases as characterAliases } from './sillytavern/character-aliases.ts'
import { catalogName, collectionRealm, isCodexItem, isOpenRealm, isRealm, itemKey, observeItems, rows, type Realm, type Discovery } from './catalog.ts'
import type { ChatSession, Variables } from './sillytavern/chat'
import type { ZhutianGameState } from './gameState'

export type Profile = typeof roster[number] & {realm:Realm; office?:string; titles?:string[]}
// 宸昭元皇飞升前后各有小传，两卷沿用同一份初遇记录。
const immortalRoster:Profile[]=immortal.map(p=>({...p,realm:'仙界' as const}))
export const profiles:Profile[] = [
  ...roster.map(p=>({...p,realm:'凡界' as const})),
  ...spirit.map(p=>({...p,realm:'灵界' as const})),
  ...immortalRoster.filter(p=>p.name!=='宸昭元皇'),
  ...additional.filter((p):p is Profile=>isRealm(p.realm)),
]
export const mortalRoster = profiles.filter(p=>p.realm==='凡界')
export const spiritRoster = profiles.filter(p=>p.realm==='灵界')
// 惛飏来自魔界，封印地在灵界。两卷共用同一份小传与初遇记录。
export const demonRoster = profiles.filter(p=>p.realm==='魔界' || p.name==='惛飏圣祖')
const rosters = {凡界:mortalRoster,灵界:spiritRoster,魔界:demonRoster,仙界:immortalRoster}
export const rosterForRealm = (realm:Realm)=>rosters[realm]
export const levels = [60,80,100] as const
type Level = typeof levels[number]
type Person = ZhutianGameState['角色面板'][number]
export type Encounter = { peak?:number; record?:Person; first:string }
// Keep the latest panel's floor number instead of duplicating its memories in the save.
export type CodexEntry = { name:string; first:string; peak?:number; floor?:number; profile?:Profile }
export type Episode = { title:string; lines:[{speaker?:string; text:string; backdrop?:string}, ...{speaker?:string; text:string; backdrop?:string}[]] }

export const episodes: Record<string,Partial<Record<Level,Episode>>> = {}

// Collective offices (e.g. 玉清七子) are searchable but cannot identify an encounter.
const immortalTitles=immortal.flatMap(p=>[...p.titles,p.office,
  ...(p.office==='玉清七子' ? [p.name.replace(/真人$/,'道长'),'玉清'+p.name.replace(/真人$/,'')] : []),
]
  .filter(title=>title.length>1 && !immortal.some(other=>other!==p && other.office===title))
  .map(title=>[title,p.name] as const))
const aliases = new Map(Object.entries({
  ...characterAliases,
  李伯阳:'李伯阳',白挽:'白挽月',
  浅间晓:'浅间咲','阿芸-艾尼瓦尔':'阿芸·艾尼瓦尔',新月姬:'月姬',新涂山鸾:'涂山鸾',
  新柳飞絮:'柳飞絮',新勿忘:'勿忘',天碟:'天蝶',
  诺敏:'诺敏·阿勒坦',托娅:'托娅·阿勒坦',伽璃:'伽璃·药罗剌',阿芸:'阿芸·艾尼瓦尔',
  莱丽塔妮:'莱丽塔妮·阿跌',婉珠:'叶勒婉珠',天蝉变:'天婵变',天蚕变:'天婵变',灵儿:'勿忘',
  昙鸾:'昙鸾菩萨',莲隐:'莲隐师太',
  千问大小姐:'千问',小白龙:'ChatGPT',GPT:'ChatGPT',
  玄阳真人:'李伯阳',玄阳真人李伯阳:'李伯阳',
  ...Object.fromEntries(immortalTitles),
  ...demonTitles,
  陨星:'斯瑞格斯',绯晏:'绯晏圣祖',烬夜:'烬夜圣祖',派蒙:'拜蒙',
  幽骸大总管:'墨菲斯托',血棘卫统领:'阿斯莫迪',
  厉怒魔将:'阿莱克托',妒怨魔将:'墨盖拉',血偿魔将:'提西福涅',
  陨星圣祖斯瑞格斯:'斯瑞格斯',烬夜圣祖巴尔:'烬夜圣祖',绯晏圣祖萨洛美:'绯晏圣祖',
  惛飏:'惛飏圣祖',幻梦圣祖:'惛飏圣祖',幻梦:'惛飏圣祖',新惛飏:'惛飏圣祖',新惛飏圣祖:'惛飏圣祖',
  '赵琰【温婉生魂】':'赵琰','赵琰【麻木村魂】':'赵琰','赵琰【滔天鬼煞】':'赵琰',
}))
export function canonical(name:string) {
  const key=name.trim().replace(/^(?:本命)?仙僵[·・：:]?\s*/u,'')
    .replace(/^(陨星圣祖|烬夜圣祖|绯晏圣祖)[\s·・：:（(]+(斯瑞格斯|巴尔|萨洛美)[)）]?$/u,'$1$2')
  return /^chatgpt$/i.test(key) ? 'ChatGPT' : aliases.get(key) ?? key
}
export function matchesProfile(name:string,query:string) {
  if(name.includes(query) || name===canonical(query)) return true
  if(immortal.some(p=>p.name===name && (p.office.includes(query) || p.place.includes(query)))) return true
  for(const [alias,target] of aliases) if(target===name && alias.includes(query)) return true
  return false
}
// These two names still occur in the mortal atlas. Their biographies belong to the spirit realm.
export const mortalNames = [...mortalRoster.map(p=>p.name), '姚江雪','勿忘']
const known=new Set(profiles.map(p=>p.name))
for(const [alias,name] of aliases) if(known.has(name)) known.add(alias)
const available=new Map(profiles.filter(p=>isOpenRealm(p.realm)).map(p=>[p.name,p.realm]))
const travelers=new Set(['罗元','天玑子','苏媚儿','神斩','林清雪','柳飞絮','涂山小九','涂山玉','涂山鸾','苍钺'])
// Existing main cast only. Adding a biography alone must not create a storyline.
const storyCast=new Set([
  '古月阴荒','月姬','林清雪','张心慈','素手医师','千问','ChatGPT','澹台烬瑶','灵月曦','夜幽',
  '苏媚儿','神斩','柳飞絮','曦瑶','姬皓月','姬清舞','姬灵均','凰',
  '三月','裴清婉','洛幽','天玑子','薇薇','冷若曦','凝霜画','沈冰夷','天婵变','阿芙佳朵',
  '阴月魔妃','罗刹雪','玲涟','熵梦','苏清晏','赵曦月','诺敏·阿勒坦','托娅·阿勒坦',
  '叶勒婉珠','博萨月','郑淼安','慕容月','宇文瑶','赵玄砚','赵桃嫣','伽璃·药罗剌','阿芸·艾尼瓦尔',
  '莱丽塔妮·阿跌','夜千泷','楚清寒','阮清秋','邱雨霞','幽兰','阮心柔','莲心','姬媚',
  '幻花','银华','涂山小九','涂山玉','涂山鸾','绯烟','卫阚骁','苍钺','温雨烟','温白皎',
  '白令仪','敖凝霜','烛云','璃月','月咏','浅间咲','聆溪','幽蘅','杨婵','殷姤','涵妭','降尘','逅卿',
])

export function validCodex(value:unknown, floors:number) {
  return Array.isArray(value) && value.every(e => e && typeof e.name==='string' && typeof e.first==='string'
    && (e.profile===undefined || (e.profile && e.profile.name===e.name && isRealm(e.profile.realm)
      && ['男','女'].includes(e.profile.sex) && [e.profile.place,e.profile.region,e.profile.bio].every(v=>typeof v==='string')))
    && (e.peak===undefined || Number.isFinite(e.peak))
    && (e.floor===undefined || (Number.isSafeInteger(e.floor) && e.floor>=0 && e.floor<floors)))
}

// Pre-opening caches are unreliable. Later saves also retain encounters from rewound floors.
const spiritOpeningRevision=9
const demonOpeningRevision=12
const cultivationRevision=13
const immortalOpeningRevision=14
const revision=15
// Older saves may record these characters only in the beast panel, regardless of their codex category.
const beastPanelCharacters = new Set([
  '幽蘅','殷姤','降尘','涵妭','逅卿','万蛊之祖',
  '魔渊分身血涡','魔渊分身黑伤','魔渊分身人屠',
])

function observe(found:Map<string,CodexEntry>, variables:Variables, floor:number) {
  const {state,cardData}=variables
  const {当前界域:realm,当前场景:first}=state.世界定位
  if(realm && !isOpenRealm(realm)) return
  const present=new Set(state.在场人物.map(p=>canonical(p.姓名)))
  for(const {name} of rows(cardData?.在场人物)) present.add(canonical(name))
  for(const beast of state.灵兽面板??[]) {
    const name=canonical(beast.名称)
    if(beastPanelCharacters.has(name)) present.add(name)
  }
  for(const name of present) {
    const home=available.get(name)
    const visiting=(realm==='灵界' && (travelers.has(name) || home==='魔界'))
      || (realm==='魔界' && name==='惛飏圣祖')
      || (realm==='仙界' && name==='宸昭元皇')
    if((home===(realm||'凡界') || visiting) && !found.has(name)) found.set(name,{name,first})
  }
  for(const p of state.角色面板) {
    const name=canonical(p.姓名)
    const last=found.get(name)
    if(!last) continue
    const peak=Number.isFinite(p.好感度) ? Math.max(last.peak??-Infinity,p.好感度) : last.peak
    found.set(name,{...last,floor,peak})
  }
}

type IndexedChat = ChatSession & {codexRevision:number; codex:CodexEntry[]; discoveries:Discovery[]}
export function trackCodex(chat:ChatSession):IndexedChat {
  const backfill=!indexed(chat)
  const found=new Map<string,CodexEntry>()
  const items=new Map<string,Discovery>()
  function visit(v:Variables, index:number) {
    observe(found,v,index)
    observeItems(items,v,known)
  }
  if(backfill) chat.messages.forEach((m,i)=>visit(m.variablesAfter,i))
  for(const e of chat.codex??[]) {
    const name=backfill ? canonical(e.name) : e.name
    if((chat.codexRevision??0)<spiritOpeningRevision && available.get(name)==='灵界') continue
    if((chat.codexRevision??0)<demonOpeningRevision && available.get(name)==='魔界') continue
    if((chat.codexRevision??0)<immortalOpeningRevision && available.get(name)==='仙界') continue
    // A rewound save may retain encounters under both names without the original floors.
    if(backfill && name==='饕雪') {
      const entry:CodexEntry=found.get(name) ?? {name,first:e.first}
      if(e.peak!==undefined && (entry.peak===undefined || e.peak>entry.peak)) entry.peak=e.peak
      if(e.floor!==undefined && (entry.floor===undefined || e.floor>entry.floor)) entry.floor=e.floor
      found.set(name,entry)
    } else if(!found.has(e.name)) found.set(e.name,e)
  }
  for(const e of chat.discoveries??[]) {
    if((chat.codexRevision??0)<demonOpeningRevision && e.realm==='魔界') continue
    if((chat.codexRevision??0)<immortalOpeningRevision && e.realm==='仙界') continue
    if(!isCodexItem(e,(chat.codexRevision??0)<cultivationRevision)) continue
    if(backfill && e.kind==='灵兽' && known.has(canonical(e.name))) continue
    const key=itemKey(e)
    if(!backfill) items.set(key,e)
    else {
      const earlier=items.get(key)
      const name=catalogName(e.kind,e.name)
      items.set(key,{...e,medicine:earlier?.medicine??e.medicine,name,realm:collectionRealm(e.kind,name,e.realm),first:earlier?.first??e.first,
        source:earlier?.source??e.source,grade:e.grade||earlier?.grade||'',detail:e.detail||earlier?.detail||''})
    }
  }
  visit(chat.variables,chat.messages.length-1)
  return {...chat,codexRevision:revision,codex:[...found.values()],discoveries:[...items.values()]}
}

function indexed(chat:ChatSession):chat is IndexedChat {
  return chat.codexRevision===revision && !!chat.codex && !!chat.discoveries
}
export function ensureCodex(chat:ChatSession) {
  return indexed(chat) ? chat : trackCodex(chat)
}

// Rewinding the same save keeps discoveries but restores bonds to the retained timeline.
export function rewindCodex(source:ChatSession, target:ChatSession):ChatSession {
  const restored=trackCodex({...target,codex:undefined,discoveries:undefined})
  const retained=new Set(restored.codex.map(e=>e.name))
  const history=ensureCodex(source)
  const extra=history.codex.filter(e=>!retained.has(e.name)).map(({name,first,profile})=>({name,first,profile}))
  const items=new Map(restored.discoveries.map(e=>[itemKey(e),e]))
  for(const e of history.discoveries) if(!items.has(itemKey(e))) items.set(itemKey(e),e)
  return {...restored,codex:[...restored.codex,...extra],discoveries:[...items.values()]}
}

export function encounters(chat:ChatSession) {
  const found=new Map<string,Encounter>()
  for(const {name,first,peak,floor} of ensureCodex(chat).codex) {
    if(!available.has(name)) continue
    const state=floor===undefined ? undefined : floor===chat.messages.length-1 ? chat.variables.state : chat.messages[floor]?.variablesAfter.state
    const record=state?.角色面板.find(p=>canonical(p.姓名)===name)
    found.set(name,{first,peak,record})
  }
  return found
}

export function chapters(profile:Profile, met?:Encounter) {
  if(!met || profile.sex!=='女' || !available.has(profile.name) || !storyCast.has(profile.name)) return []
  return levels.map(level=>{
    const unlocked=(met.peak??0)>=level
    return {level,unlocked,episode:unlocked?episodes[profile.name]?.[level]:undefined}
  })
}
