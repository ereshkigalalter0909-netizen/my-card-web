import { outline, routes } from '../identity'
import type { Lorebook, LorebookEntry } from './importer'
import { aliases } from './character-aliases'

type Rule = {
  title: string
  name: string
  kind: '角色' | '地点'
  keys: string[]
  realms: string[]
  places: string[]
}

export type Schedule = {
  newOutline: boolean
  aliases: Record<string,string>
  rules: Rule[]
  companions: string[]
  companionProfiles: Record<string,string>
}
export type Selection = { name: string; reason: string; chars: number; character?: boolean }
export function stageFor(entry: LorebookEntry) {
  if (Number(entry.uid) === 62 && entry.comment === '动态内容控制权') return 'characters'
  if (Number(entry.uid) === 27 && entry.comment === '区域加载') return 'locations'
}

// Optional author metadata. Only consume a complete, recognized header at the
// start of an entry. Neither marker nor keys are sent as setting prose.
function metadata(entry: LorebookEntry) {
  const match = entry.content?.match(/^\s*【调度】([\s\S]*?)【\/调度】\s*/)
  if (!match || !entry.comment) return
  const fields = new Map<string,string>()
  for (const line of match[1].split('\n')) {
    const pair = line.match(/^\s*([^:：]+?)\s*[:：]\s*(.+?)\s*$/)
    if (pair) fields.set(pair[1],pair[2])
  }
  const list = (field: string) => (fields.get(field) ?? '').split(/[、,，|]/).map(v=>v.trim()).filter(Boolean)
  const kind = fields.get('加载类型')
  const name = fields.get(kind === '角色' ? '角色名称' : '地点名称')
  if (!name || (kind !== '角色' && kind !== '地点')) return
  const rule: Rule = {
    kind, name, title:String(entry.comment).trim(), keys:[name,...list('别名')],
    realms:list('所属界域'), places:[...list('所属区域'),...list('关联地点')],
  }
  return {rule, content:entry.content!.slice(match[0].length)}
}

// Use direct intent, not keywords found inside another lorebook entry.
function catalogRelevant(entry: LorebookEntry, input: string, recent: string, realm: string, system: string) {
  const title = String(entry.comment)
  if (title === '蛊修名录') {
    const keys = Array.isArray(entry.key) ? entry.key : String(entry.key ?? '').split(',')
    return /蛊修|炼蛊/.test(system) || keys.some(key=>key && key !== '系统商城' && recent.includes(key))
  }
  if (!/^(凡|灵|仙)界丹方$/.test(title)) return
  const domain = title.slice(0,2)
  for (const m of (entry.content ?? '').matchAll(/^ {4}([^\s:：]+)[:：]/gm)) {
    if (recent.includes(m[1])) return true
  }
  const explicit = input.match(/([凡灵仙]界)(?:的|专属|所有)?(?:丹方|药方|炼丹|丹药|仙丹)/g)
  if (explicit) return explicit.some(term => term.startsWith(domain))
  return realm.includes(domain) && /丹方|炼丹|炼制.{0,10}丹|开炉|丹药|药方/.test(recent)
}

export function scheduleBook(book: Lorebook, input: string, previous: string, realm: string, system: string, companions: string[] = []) {
  const active = (entry: LorebookEntry) => !entry.disable && !entry.excluded && entry.content?.trim()
  const stages = new Set(book.entries.filter(e=>active(e) && e.constant).map(stageFor))
  if (!stages.has('characters') || !stages.has('locations')) return
  const schedule: Schedule = {
    newOutline:book.entries.some(e=>active(e) && outline(e) === routes[1]),
    aliases:{...aliases}, rules:[], companions, companionProfiles:Object.create(null),
  }
  const recent = previous + '\n' + input
  const deferred: string[] = []
  const entries = book.entries.map(entry => {
    // Disabled profile entries are lookup targets for the built-in scripts. Never
    // turn their keywords/places into automatic triggers.
    if (entry.disable && !entry.excluded && entry.content && entry.comment) {
      const meta = metadata(entry)
      if (meta?.rule.kind === '角色') {
        const {name, keys, title} = meta.rule
        if (keys.some(k => companions.includes(k))) {
          schedule.companionProfiles[name] = title
          for (const key of keys) schedule.aliases[key] = name
        }
        return {...entry,content:meta.content}
      }
      if (companions.length) {
        const name = entry.character || entry.content.match(/^\s*<character_([^>]+)>/u)?.[1]
        if (name && companions.includes(name)) schedule.companionProfiles[name] = String(entry.comment).trim()
      }
    }
    if (!active(entry)) return entry
    if (stageFor(entry)) return {...entry, content:'[前端调度]', preventRecursion:true}
    const meta = metadata(entry)
    if (meta) {
      schedule.rules.push(meta.rule)
      if (meta.rule.kind === '角色') {
        for (const key of meta.rule.keys) schedule.aliases[key] = meta.rule.name
      }
      return {...entry, content:meta.content, disable:true}
    }
    const relevant = catalogRelevant(entry,input,recent,realm,system)
    if (relevant === undefined) return entry
    if (!relevant) deferred.push(String(entry.comment))
    return {...entry, constant:relevant, disable:!relevant, excludeRecursion:true, preventRecursion:true}
  })
  return {schedule,book:{...book,entries},deferred}
}
