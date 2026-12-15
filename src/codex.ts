import roster from './card/mortal-codex.json' with {type:'json'}
import additional from './card/realm-codex.json' with {type:'json'}
import { isRealm, isUndead, itemKey, observeItems, rows, type Realm, type Discovery } from './catalog.ts'
import type { ChatSession, Variables } from './sillytavern/chat'
import type { ZhutianGameState } from './gameState'

export type Profile = typeof roster[number] & {realm:Realm}
export const profiles:Profile[] = [...roster.map(p=>({...p,realm:'凡界' as const})), ...additional.filter((p):p is Profile=>isRealm(p.realm))]
export const mortalRoster = profiles.filter(p=>p.realm==='凡界')
export const levels = [60,80,100] as const
type Level = typeof levels[number]
type Person = ZhutianGameState['角色面板'][number]
export type Encounter = { peak?:number; record?:Person; first:string }
// Keep the latest panel's floor number instead of duplicating its memories in the save.
export type CodexEntry = { name:string; first:string; peak?:number; floor?:number; profile?:Profile }
export type Episode = { title:string; lines:[{speaker?:string; text:string; backdrop?:string}, ...{speaker?:string; text:string; backdrop?:string}[]] }

// Independent of scene avatars. Add approved art URLs and authored scenes by canonical name.
export const illustrations: Record<string,string> = {}
export const episodes: Record<string,Partial<Record<Level,Episode>>> = {}

const aliases = new Map(Object.entries({
  诺敏:'诺敏·阿勒坦',托娅:'托娅·阿勒坦',伽璃:'伽璃·药罗剌',阿芸:'阿芸·艾尼瓦尔',
  莱丽塔妮:'莱丽塔妮·阿跌',婉珠:'叶勒婉珠',天蝉变:'天婵变',天蚕变:'天婵变',灵儿:'勿忘',
  陨星圣祖:'斯瑞格斯',玄阳真人:'李伯阳',玄阳真人李伯阳:'李伯阳',
}))
export function canonical(name:string) {
  const key=name.trim().replace(/^(?:本命)?仙僵[·・：:]?\s*/u,'')
  return aliases.get(key) ?? key
}
const known=new Set(profiles.map(p=>p.name))

export function validCodex(value:unknown, floors:number) {
  return Array.isArray(value) && value.every(e => e && typeof e.name==='string' && typeof e.first==='string'
    && (e.profile===undefined || (e.profile && e.profile.name===e.name && isRealm(e.profile.realm)
      && ['男','女'].includes(e.profile.sex) && [e.profile.place,e.profile.region,e.profile.bio].every(v=>typeof v==='string')))
    && (e.peak===undefined || Number.isFinite(e.peak))
    && (e.floor===undefined || (Number.isSafeInteger(e.floor) && e.floor>=0 && e.floor<floors)))
}

const undeadNames = new Set(['幽蘅','殷姤','降尘','涵妭','逅卿'])

// Ordinary characters require a cast appearance. Undead companions can also appear in the beast panel.
function observe(found:Map<string,CodexEntry>, variables:Variables, floor:number) {
  const {state,cardData}=variables
  const {当前界域:realm,当前场景:first,当前区域:region}=state.世界定位
  const present=new Set(state.在场人物.map(p=>canonical(p.姓名)))
  for(const {name} of rows(cardData?.在场人物)) present.add(canonical(name))
  for(const beast of state.灵兽面板??[]) {
    const name=canonical(beast.名称)
    if(undeadNames.has(name) || name==='万蛊之祖' || isUndead(beast) || beast.名称.startsWith('仙僵')) present.add(name)
  }
  for(const name of present) {
    if(found.has(name)) continue
    if(known.has(name)) { found.set(name,{name,first}); continue }
    const data=[...rows(cardData?.在场人物),...rows(cardData?.角色面板),...rows(cardData?.灵兽面板),
      ...rows(state.在场人物),...rows(state.角色面板),...rows(state.灵兽面板)]
      .find(r=>canonical(r.name)===name && typeof r.data.性别==='string' && /^[男女]/.test(r.data.性别))?.data
    if(data && isRealm(realm) && name) {
      const profile={name,sex:String(data.性别)[0],realm,region:region??'',place:first,bio:typeof data.介绍==='string'?data.介绍:''}
      found.set(name,{name,first,profile})
    }
  }
  for(const p of state.角色面板) {
    const name=canonical(p.姓名)
    const last=found.get(name)
    if(!last) continue
    const peak=Number.isFinite(p.好感度) ? Math.max(last.peak??-Infinity,p.好感度) : last.peak
    found.set(name,{...last,floor,peak})
  }
}

export function trackCodex(chat:ChatSession) {
  const backfill=!chat.codex || !chat.discoveries
  const found=new Map<string,CodexEntry>()
  const items=new Map<string,Discovery>()
  function visit(v:Variables, index:number) {
    observe(found,v,index)
    observeItems(items,v,known)
  }
  if(backfill) chat.messages.forEach((m,i)=>visit(m.variablesAfter,i))
  for(const e of chat.codex??[]) if(!found.has(e.name)) found.set(e.name,e)
  for(const e of chat.discoveries??[]) items.set(itemKey(e),e)
  visit(chat.variables,chat.messages.length-1)
  return {...chat,codex:[...found.values()],discoveries:[...items.values()]}
}

function indexed(chat:ChatSession):chat is ReturnType<typeof trackCodex> {
  return !!chat.codex && !!chat.discoveries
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
  for(const {name,first,peak,floor,profile} of chat.codex ?? trackCodex(chat).codex) {
    if(!known.has(name) && !profile) continue
    const state=floor===undefined ? undefined : floor===chat.messages.length-1 ? chat.variables.state : chat.messages[floor]?.variablesAfter.state
    const record=state?.角色面板.find(p=>canonical(p.姓名)===name)
    found.set(name,{first,peak,record})
  }
  return found
}

export function chapters(profile:Profile, met?:Encounter) {
  if(!met || profile.sex!=='女') return []
  return levels.map(level=>{
    const unlocked=(met.peak??0)>=level
    return {level,unlocked,episode:unlocked?episodes[profile.name]?.[level]:undefined}
  })
}
