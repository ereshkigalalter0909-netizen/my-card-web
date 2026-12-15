import roster from './card/mortal-codex.json' with {type:'json'}
import type { ChatSession } from './sillytavern/chat'
import type { ZhutianGameState } from './gameState'

export const mortalRoster = roster
export type Profile = typeof roster[number]
export const levels = [60,80,100] as const
type Level = typeof levels[number]
type Person = ZhutianGameState['角色面板'][number]
export type Encounter = { peak?:number; record?:Person; first:string }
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

// Rebuild from the branch's committed snapshots. No separate cross-save unlock cache.
export function encounters(chat:ChatSession) {
  const found=new Map<string,Encounter>()
  function visit(state:ZhutianGameState) {
    const present=new Set(state.在场人物.map(p=>canonical(p.姓名)))
    const first=state.世界定位.当前场景
    for(const key of present) {
      if(known.has(key) && !found.has(key)) found.set(key,{first})
    }
    for(const p of state.角色面板) {
      const key=canonical(p.姓名)
      if(!known.has(key)) continue
      // Opening sheets also contain remote observers who have never met the player.
      const bond=p.关系阶段?.trim()
      const prior=bond && !/未见|未曾|未相|尚未|素未|不相识|未接触|陌生|^暗中|幕后|远程|单方面关注|未结识|未谋面/.test(bond)
        && /旧识|初识|相识|初见|初遇|相逢|见过|点头之交|好友|朋友|故交|故人|挚交|至交|熟人|熟识|相知|相恋|亲密|亲近|同伴|道侣|伴侣|恋人|未婚|夫妻|爱人|师徒|恩人|仇敌|死敌|宿敌|前任|青梅|竹马|家人|母子|父子|养母|师尊|血契/.test(bond)
      const last=found.get(key)
      if(!last && !prior) continue
      const peak=Number.isFinite(p.好感度) ? Math.max(last?.peak??-Infinity,p.好感度) : last?.peak
      found.set(key,{first:last?.first ?? '旧识',record:p,peak})
    }
  }
  for(const m of chat.messages) visit(m.variablesAfter.state)
  visit(chat.variables.state)
  return found
}

export function chapters(profile:Profile, met?:Encounter) {
  if(!met || profile.sex!=='女') return []
  return levels.map(level=>{
    const unlocked=(met.peak??0)>=level
    return {level,unlocked,episode:unlocked?episodes[profile.name]?.[level]:undefined}
  })
}
