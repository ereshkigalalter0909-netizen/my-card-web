import roster from './card/mortal-codex.json' with {type:'json'}
import type { ChatSession } from './sillytavern/chat'
import type { ZhutianGameState } from './gameState'

export const mortalRoster = roster
export type Profile = typeof roster[number]
export const levels = [60,80,100] as const
type Level = typeof levels[number]
type Person = ZhutianGameState['角色面板'][number]
export type Encounter = { peak?:number; record?:Person; first:string }
// Keep the latest panel's floor number instead of duplicating its memories in the save.
export type CodexEntry = { name:string; first:string; peak?:number; floor?:number }
export type Episode = { title:string; lines:[{speaker?:string; text:string; backdrop?:string}, ...{speaker?:string; text:string; backdrop?:string}[]] }

// Independent of scene avatars. Add approved art URLs and authored scenes by canonical name.
export const illustrations: Record<string,string> = {}
export const episodes: Record<string,Partial<Record<Level,Episode>>> = {}

const aliases = new Map(Object.entries({
  诺敏:'诺敏·阿勒坦',托娅:'托娅·阿勒坦',伽璃:'伽璃·药罗剌',阿芸:'阿芸·艾尼瓦尔',
  莱丽塔妮:'莱丽塔妮·阿跌',婉珠:'叶勒婉珠',天蝉变:'天婵变',天蚕变:'天婵变',灵儿:'勿忘',
}))
export function canonical(name:string) {
  const key=name.trim()
  return aliases.get(key) ?? key
}
const known=new Set(roster.map(p=>p.name))

export function validCodex(value:unknown, floors:number) {
  return Array.isArray(value) && value.every(e => e && typeof e.name==='string' && typeof e.first==='string'
    && (e.peak===undefined || Number.isFinite(e.peak))
    && (e.floor===undefined || (Number.isSafeInteger(e.floor) && e.floor>=0 && e.floor<floors)))
}

// Only committed cast membership creates an entry. Panel data can enrich it afterwards.
function observe(found:Map<string,CodexEntry>, state:ZhutianGameState, floor:number) {
  for(const p of state.在场人物) {
    const name=canonical(p.姓名)
    if(known.has(name) && !found.has(name)) found.set(name,{name,first:state.世界定位.当前场景})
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
  const found=new Map(chat.codex?.map(e=>[e.name,e]))
  // Pre-codex saves need a single chronological backfill.
  if(!chat.codex) chat.messages.forEach((m,i)=>observe(found,m.variablesAfter.state,i))
  observe(found,chat.variables.state,chat.messages.length-1)
  return {...chat,codex:[...found.values()]}
}

// Rewinding the same save keeps discoveries but restores bonds to the retained timeline.
export function rewindCodex(source:ChatSession, target:ChatSession):ChatSession {
  const restored=trackCodex({...target,codex:undefined})
  const retained=new Set(restored.codex.map(e=>e.name))
  const history=source.codex ?? trackCodex(source).codex
  const extra=history.filter(e=>!retained.has(e.name)).map(({name,first})=>({name,first}))
  return {...restored,codex:[...restored.codex,...extra]}
}

export function encounters(chat:ChatSession) {
  const found=new Map<string,Encounter>()
  for(const {name,first,peak,floor} of chat.codex ?? trackCodex(chat).codex) {
    if(!known.has(name)) continue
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
