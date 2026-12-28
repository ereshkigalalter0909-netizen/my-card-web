import basics from '../card/character-basics.json' with { type: 'json' }
import { fields, parseDay, stage, stages, YEAR, type Fields } from '../calendar.ts'
import { rows } from '../catalog.ts'
import { canonical } from '../codex.ts'
import { aliases } from './character-aliases.ts'
import type { ChatSession, Variables } from './chat'

type Names = Record<string,string>
type Profile = { female?: boolean; age?: number; minAge?: number; level?: string; outfit?: string }
// Curated public basics of the main cast. Never read a world book on opening a panel.
const profiles = new Map<string,Profile>(Object.entries(basics))
export function characterName(value: string, names: Names = aliases) {
  const key = value.trim().replace(/^(?:本命)?仙僵[·・：:]?\s*/u,'')
  if (Object.hasOwn(names,key)) return names[key]
  if (Object.hasOwn(aliases,key)) return aliases[key]
  return profiles.has(key) ? key : canonical(key)
}

export function uniqueCharacterNames(names: string[] = []) {
  return [...new Set(names.map(name => characterName(name)))]
}

function clean(...values:unknown[]) {
  for (const value of values) {
    if (typeof value !== 'string' && typeof value !== 'number') continue
    const s = String(value).trim()
    if (s && !/^(无|暂无|不详|未知|无记录|未记录|未设定|未填写|暂无记录|空|null|none|[—-]+)$/i.test(s)) return s
  }
}

function read(data: Fields) {
  const age = clean(data.实际年龄,data.年龄,data.骨龄)?.match(/^(\d{1,9})\s*岁?$/)
  return {
    age: age ? Number(age[1]) : undefined,
    level: clean(data.境界,data.修为境界,data.修为),
    realm: clean(data.所在界域),
    outfit: clean(data.服装,data.当前服装,data.衣着,data.当前衣着,data.穿着),
    thought: clean(data.想法,data.当前想法,data.内心想法,data.心声),
    motive: clean(data.隐藏动机), attitude: clean(data.对玩家态度),
    status: clean(data.当前状态,data.状态), threat: clean(data.威胁等级),
    relation: clean(data.关系阶段), affinity: clean(data.好感度),
    life: clean(data.生死状态,data.战斗状态),
    dead: data.已死亡 ?? data.死亡,
  }
}

type Info = ReturnType<typeof read>
type Change = { floor:number; label:string; value:string }
type RecordState = {
  name:string; floor:number; seenDay?:number; firstDay?:number; day?:number
  ageDays:number; practiceDays:number; dead:boolean; info:Partial<Info>
  previous:Partial<Record<'bond'|'cast',Partial<Info>>>; changes:Change[]
  bond?: Variables['state']['角色面板'][number]
}
const deadState = /^(?:已)?(?:死亡|身死|战死|阵亡|陨落|伏诛|被斩杀|魂飞魄散|形神俱灭|身死道消)$/
function advance(p:RecordState, day?:number) {
  if (day === undefined) return
  p.firstDay ??= day
  const elapsed = Math.max(0,day - (p.day ?? day))
  p.day = day
  if (p.dead) return
  p.ageDays += elapsed
  if (!/封印|冰封|沉眠|修为尽失|修为被废|无法修炼/.test(p.info.status ?? '')) p.practiceDays += elapsed
}

// A persistent bond and the cast can each carry old fields for many turns.
// Only a changed field in its own source establishes a new baseline.
function update(p:RecordState, data:Fields, source:'bond'|'cast', floor:number) {
  const next = read(data)
  const previous:Partial<Info> = p.previous[source] ??= {}
  for (const key of Object.keys(next) as (keyof Info)[]) {
    const value = next[key]
    if (value === undefined || previous[key] === value) continue
    Object.assign(previous,{[key]:value})
    if (p.info[key] === value) continue
    if (key === 'age') p.ageDays = 0
    if (key === 'level') p.practiceDays = 0
    if (key === 'outfit' || key === 'thought') {
      p.changes.push({floor,label:key==='outfit'?'衣着':'想法',value:String(value)})
    }
    if (key==='life' || key==='status' || key==='dead') {
      if (value===true || value==='true' || deadState.test(String(value))) p.dead = true
      if (value===false || value==='false' || /^(已)?(复活|重生|生还|存活)$/.test(String(value))) p.dead = false
    }
    Object.assign(p.info,{[key]:value})
  }
}

const parts = ['初期','中期','后期','圆满']
function growth(name:string, level:string|undefined, realm:string|undefined, days:number) {
  const start = stage(level)
  if (!start || !level || /蛊|凡人|封印|跌落|压制/.test(level)) return {level}
  const normalized = level.replace(/^(?:练体|[练炼]气)/,'炼体').replace(/^结丹/,'金丹')
    .replace(/^太乙(?!金仙)/,'太乙金仙').replace(/^大罗(?!金仙)/,'大罗金仙')
  const rank = stages.findIndex(([title])=>normalized.startsWith(title))
  if (rank < 1 || rank > 13) return {level}
  // Stable individual pace (90–110%). Advance by stage, never loop over years.
  let seed = 0
  for (const c of name) seed = (seed*31+c.charCodeAt(0))%21
  let left = days * (90 + seed) / 100
  const cap = realm === '凡界' ? 5 : realm === '灵界' || realm === '魔界' ? 9 : realm === '仙界' ? 13 : rank
  let i = rank
  let part = Math.round((start.days - stage(stages[i][0])!.days)*4 / (stages[i][2]*YEAR))
  let projected = level
  for (;;) {
    if (i >= cap && part >= 3) return {level:projected}
    const cost = stages[i][2]*YEAR/4
    if (left < cost) return {level:projected,progress:Math.floor(left*100/cost)}
    left -= cost
    if (++part === 4) { i++; part = 0 }
    projected = stages[i][0]+parts[part]
  }
}

function finish(p:RecordState, present:boolean) {
  const {name,info,floor,seenDay,changes,dead,bond} = p
  const profile = profiles.get(name)
  const knownAge = info.age ?? profile?.age
  const baseAge = knownAge ?? profile?.minAge
  const age = baseAge === undefined ? undefined : baseAge + Math.floor(p.ageDays/YEAR)
  const ageLabel = age === undefined ? undefined : (knownAge === undefined ? '至少 ' : '') + age + ' 岁'
  const baseLevel = info.level ?? profile?.level
  const {level,progress} = growth(name,baseLevel,info.realm,p.practiceDays)
  return {
    ...info, name, present, floor, seenDay, changes, dead, bond,
    mainFemale: profile?.female === true,
    age, ageLabel,
    years: Math.floor(((p.day ?? 0)-(p.firstDay ?? 0))/YEAR),
    level, progress, projected: level !== baseLevel, baseLevel,
    outfit: info.outfit ?? profile?.outfit, defaultOutfit: !info.outfit && !!profile?.outfit,
  }
}
export type PersonalPanel = ReturnType<typeof finish>

// Replay this save branch only. Regional mentions, prefilled bonds, summaries
// and pins cannot create an encounter. Missing birthdays stay unknown.
export function characterPanels(chat:ChatSession, names:Names=aliases, only?:Set<string>) {
  const people = new Map<string,RecordState>()
  function visit(v:Variables, floor:number) {
    const raw = v.cardData
    const world = v.state.世界定位
    const day = v.chronicle?.day ?? parseDay(world?.时间) ?? parseDay(fields(raw?.世界定位).时间)
    const cast = new Map<string,Fields>()
    for (const {name:label,data} of rows(raw?.在场人物 ?? v.state.在场人物)) {
      const name = characterName(label,names)
      if (!clean(name) || (only && !only.has(name))) continue
      cast.set(name,data)
      if (!people.has(name)) people.set(name,{name,floor,ageDays:0,practiceDays:0,dead:false,info:{},previous:{},changes:[]})
    }
    for (const {name,data} of rows(raw?.角色面板 ?? v.state.角色面板)) {
      const p = people.get(characterName(name,names))
      if (!p) continue
      advance(p,day)
      update(p,data,'bond',floor)
    }
    for (const bond of v.state.角色面板 ?? []) {
      const p = people.get(characterName(bond.姓名,names))
      if (p) p.bond = bond
    }
    for (const [name,data] of cast) {
      const p = people.get(name)!
      advance(p,day)
      p.floor = floor
      p.seenDay = day ?? p.seenDay
      p.info.realm = clean(world?.当前界域,p.info.realm)
      update(p,data,'cast',floor)
    }
    for (const [key,value] of Object.entries(fields(raw?.剧情标记 ?? v.state.剧情标记))) {
      if (!key.endsWith('_死亡') || (value !== true && value !== 'true')) continue
      const p = people.get(characterName(key.slice(0,-3),names))
      if (p) { advance(p,day); p.dead = true }
    }
    return {cast,day}
  }
  chat.messages.forEach((m,i)=>visit(m.variablesAfter,i+1))
  const {cast,day} = visit(chat.variables,chat.messages.length)
  const panels = new Map<string,PersonalPanel>()
  for (const [name,p] of people) {
    advance(p,day)
    panels.set(name,finish(p,cast.has(name)))
  }
  return panels
}

export function hongchenPanels(chat:ChatSession) {
  return [...characterPanels(chat).values()].filter(p=>p.mainFemale)
    .sort((a,b)=>Number(b.present)-Number(a.present) || b.floor-a.floor)
}
