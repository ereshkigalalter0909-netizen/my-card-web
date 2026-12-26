import type { ChatSession } from './chat'
import { aliases } from './character-aliases'
import { characterName as canonical, characterPanels } from './character-panels'

type Entry = { floor: number; kind: '羁绊' | '关系' | '态度' | '相处片段'; text: string }
type Person = { name: string; present: boolean; entries: Entry[] }
type Names = Record<string,string>
const important = /约定|相约|约好|重逢|再见|救|承诺|发誓|立誓|恩情|身世|托付|结为|决裂|背叛|分别|告别|道别|诀别/
const privateScene = /不知情|无人知|并不知|未曾告知|远在|另一边|与此同时|背地|背着|暗自|心中|心想|心道|内心|暗想|独自|梦中|听说|据说|传闻|如果|假如|倘若|假设|要是|[？?]/
const meaningful = (s: string) => !!s && !/^(无|暂无|未知|无记录|未记录|暂无记忆|无记忆|未设定|空|null|none|-|\d+)$/i.test(s)

// Rebuild only from snapshots on this branch. No separate store can survive a
// rewind, and no generated summary, player draft or hidden motive is indexed.
export function characterMemories(chat: ChatSession, names: Names = aliases, only?: Set<string>) {
  const panels = characterPanels(chat,names,only)
  const people = new Map<string,Person>()
  const seen = new Map<string,Set<string>>()
  const latest = new Map<string,string>()
  let previous = new Set<string>()
  chat.messages.forEach(({variablesAfter,parsed},index) => {
    const state = variablesAfter.state
    const floor = index + 1
    const add = (name: string, kind: Entry['kind'], raw: string) => {
      const text = raw?.trim() ?? ''
      if (!meaningful(name) || !meaningful(text) || (only && !only.has(name))) return
      if (kind === '关系' || kind === '态度') {
        const key = name + '/' + kind
        if (latest.get(key) === text) return
        latest.set(key,text)
      } else {
        const history = seen.get(name) ?? new Set<string>()
        if (history.has(text)) return
        history.add(text)
        seen.set(name,history)
      }
      if (!people.has(name)) people.set(name,{name,present:!!panels.get(name)?.present,entries:[]})
      people.get(name)!.entries.push({floor,kind,text})
    }
    const present = new Set<string>()
    for (const p of state.在场人物) {
      const name = canonical(p.姓名,names)
      present.add(name)
      add(name,'态度',p.对玩家态度)
    }
    for (const p of state.角色面板) {
      const name = canonical(p.姓名,names)
      for (const line of p.羁绊记忆 ?? []) add(name,'羁绊',line)
      if (present.has(name) || previous.has(name)) add(name,'关系',p.关系阶段)
    }
    // Use a named, short interaction only. On the departure floor keep
    // farewells, never other things the narrator describes after the parting.
    const candidates = [...new Set([...present,...previous])].filter(n=>!only || only.has(n))
    if (candidates.length) {
      const sentences = parsed.maintext.match(/[^。！？!?\n]+[。！？!?]?/g) ?? []
      for (const sentence of sentences) {
        const text = sentence.trim()
        if (text.length > 115 || privateScene.test(text) || !important.test(text)) continue
        for (const name of candidates) {
          if (!present.has(name) && !/分别|告别|道别|诀别|辞别/.test(text)) continue
          const subject = Object.keys(names).find(a=>names[a] === name && text.includes(a)) ?? (text.includes(name) ? name : '')
          if (!subject) continue
          const [before,after] = text.split(subject)
          if (!/(救下了?|救了|救出|救回|护住|向|与|和|同|告诉|告别|辞别|托付给|答应|对)$/.test(before) &&
              !/^(?:曾|终于|轻声|含泪|郑重|亲口|[向与和对同](?:你|我|玩家)|主动|又|也|却|[，、：\s]){0,5}(?:救|约|相约|告别|道别|分别|辞别|托付|答应|承诺|发誓|立誓|身世|说出|透露|坦白|告诉|结为|决裂|背叛|(?:将|把).{0,24}(?:告诉|透露|坦白|托付给)了?(?:玩家|你|我))/.test(after)) continue
          add(name,'相处片段',text)
        }
      }
    }
    previous = present
  })
  for (const [name,panel] of panels) {
    if (!people.has(name)) people.set(name,{name,present:panel.present,entries:[]})
  }
  return [...people.values()].map(p=>({...p,panel:panels.get(p.name)}))
    .sort((a,b)=> Number(b.present)-Number(a.present) ||
      (b.entries.at(-1)?.floor ?? b.panel?.floor ?? 0)-(a.entries.at(-1)?.floor ?? a.panel?.floor ?? 0))
}

export function characterPrompt(chat: ChatSession, loaded: Set<string>, names: Names, budget: number) {
  if (chat.memoryEnabled === false || !loaded.size) return ''
  const candidates = [...chat.variables.state.在场人物.map(p => p.姓名), ...(chat.variables.companions ?? [])]
  const active = new Set(candidates.map(name => canonical(name,names)).filter(n => loaded.has(n)))
  if (!active.size) return ''
  const header = '\n【人物旧忆】各人仅知本人亲历或被告知之事。分别后他人经历不可视为已知，关系与约定以最新进展为准。'
  const encoder = new TextEncoder()
  const footer = '\n【人物旧忆结束】'
  let remaining = Math.min(2700,budget) - encoder.encode(header + footer).length
  if (remaining < 50) return ''
  const ranked = characterMemories(chat,names,active).map(({name,entries,panel})=>{
    const recent = entries.slice().reverse()
    const events = recent.filter(e=>e.kind === '羁绊' || e.kind === '相处片段')
    const priority = [events[0],...events.filter(e=>important.test(e.text)).slice(0,3),
      recent.find(e=>e.kind === '关系'),recent.find(e=>e.kind === '态度'),...events.slice(0,5)]
    return {name,panel,rows:[...new Set(priority.filter((e): e is Entry => !!e))], selected:[] as Entry[]}
  })
  for (let i=0; i<8; i++) {
    for (const {name,rows,selected} of ranked) {
      const row = rows[i]
      if (!row || row.text.length > 240) continue
      const size = encoder.encode(format(name,row)).length
      if (size > remaining) continue
      selected.push(row)
      remaining -= size
    }
  }
  function format(name: string, row: Entry) {
    return '\n' + name + ' · 第' + row.floor + '层 · ' + row.kind + '：' + row.text
  }
  // Give old promises priority. Private thoughts and motives stay out of recall.
  const body = ranked.map(({name,selected,panel})=>{
    const past = selected.sort((a,b)=>a.floor-b.floor).map(e=>format(name,e)).join('')
    if (!panel || panel.dead) return past
    const details = [panel.ageLabel?.replaceAll(' ',''),panel.level,
      !panel.defaultOutfit && panel.outfit && panel.outfit.length <= 72 && panel.outfit].filter(Boolean)
    if (!details.length) return past
    const line = '\n'+name+' · 年表参考（已计流年，剧情实录优先）· '+details.join('，')
    const size = encoder.encode(line).length
    if (size > remaining) return past
    remaining -= size
    return past + line
  }).join('')
  return body ? header + body + footer : ''
}
