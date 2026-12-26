import type { LorebookEntry } from './sillytavern/importer'
import type { Place } from './atlas'

// The book contains executable templates. Only inspect literal declarations
// and structured profile fields, never run the loader or scan the story.
export function quotedNames(text = '') {
  return [...text.matchAll(/['"]([^'"\r\n]+)['"]/g)].map(m=>m[1])
}

export function pairs(text: string, key: string) {
  const block = text.match(new RegExp('\\b' + key + '\\s*=\\s*\\{([^}]*)\\}'))?.[1] ?? ''
  const result = new Map<string,string>()
  const fields=/(?:^|,)\s*['"]([^'"\r\n]+)['"]\s*:\s*(?:[\w$]+\s*\?\s*['"]([^'"\r\n]+)['"]\s*:\s*)?['"]([^'"\r\n]+)['"]/g
  for (const [,k,alternate,v] of block.matchAll(fields)) {
    if(alternate && alternate!==v && alternate.replace(/([-_])新([^_-]+)$/, '$1$2')!==v) continue
    result.set(k,v)
  }
  return result
}

export function readMapBindings(zones:string, cast:string) {
  const titled=pairs(zones,'SPECIAL_TITLE_MAP')
  const characters=pairs(cast,'CHAR_WI_MAP')
  const aliases=pairs(cast,'NAME_ALIAS')
  // Newer books build CHAR_WI_MAP at runtime. The remaining arrays are
  // activation keywords, sometimes the names of *other* people in one entry.
  const specs=cast.match(/\bCHAR_SPECS\s*=\s*\[([\s\S]*?)\]\s*;/)?.[1] ?? ''
  for (const [,name,path] of specs.matchAll(/\[\s*['"]([^'"\r\n]+)['"]\s*,\s*['"]([^'"\r\n]+)['"]\s*,\s*(?=\[|isNewOutline)/g)) {
    characters.set(name,path)
  }
  const groups:{sect:string;spiritOnly:boolean;patterns:string[];people:string[]}[]=[]
  const table=cast.match(/\bzoneToChars\s*=\s*\[([\s\S]*?)\]\s*;/)?.[1] ?? ''
  for (const [row] of table.matchAll(/\{[^{}]*\}/g)) {
    const sect=row.match(/\b(?:sect|s)['"]?\s*:\s*['"]([^'"]+)['"]/)?.[1] ?? ''
    const spiritOnly=/\b(?:lingOnly|l)["']?\s*:\s*(?:true|1)\b/.test(row)
    const patterns=quotedNames(row.match(/\b(?:pattern|p)['"]?\s*:\s*\[([^\]]+)\]/)?.[1])
    const people=quotedNames(row.match(/\b(?:chars|c)['"]?\s*:\s*\[([^\]]+)\]/)?.[1])
    if(people.length) groups.push({sect,spiritOnly,patterns,people})
  }
  return {titled,characters,aliases,groups}
}

// Only labels that identify people. Entries also describe treasures, scenery,
// past encounters and guest characters, none of which imply residence.
const role=/(?:主事者|城主|宗主|教主|阁主|宫主|府主|谷主|门主|庄主|坊主|族长|掌教(?:真人|天师)?|掌门|长老[一二三四五六七八九十]?|老祖|鲛祖|师太|首座|师兄|师妹|圣子|圣女|弟子|真传|少主|少尊|战将|大将|统领|总管|总督|巡察使|蛟王|蛟尊|鲛皇|祭司|大掌柜|掌柜|大祭酒|国师|夏皇|皇后|皇子|公主|主宰|镇宗灵兽|古兽|大兄|二兄|三弟|部主|浊渊使|使者)$/
const personalName=/^[\u3400-\u9fff]{2,6}(?:·[\u3400-\u9fff]{2,6})?$/
function profilePeople(body:string, assign:(name:string,location:string)=>void) {
  const people=new Set<string>()
  const raw=body.split(/\r?\n/)
  const lines=raw.map(l=>l.trim().replace(/^[-*]\s+/,'').replaceAll('**',''))
  let section=-1, child=-1
  let current:{name:string;indent:number}|undefined
  for (const [i,line] of lines.entries()) {
    if(!line) continue
    const indent=raw[i].length-raw[i].trimStart().length
    if(current && indent<=current.indent) current=undefined
    // Keep a posting under the individual who holds it, not the entire sect.
    if(current) {
      for(const [,place] of line.matchAll(/(?:掌管|镇守|驻守|坐镇|常驻|每次围攻)【([^【】]+)】/g)) {
        assign(current.name,place)
      }
    }
    if(indent<=section) section=-1
    if(/^关键人物[:：]$/.test(line)) {
      section=indent
      child=-1
      continue
    }
    if(section>=0 && child<0) child=indent
    if(/主要真传弟子[:：]$/.test(lines[i-1]??'')) {
      for(const [,student] of line.split(/[（(]/)[0].matchAll(/【([^【】]+)】/g)) {
        if(personalName.test(student)) people.add(student)
      }
    }
    // Standalone cards, city dossiers and named sections in shared cards.
    let name=line.match(/^(?:姓名|角色名称|人物姓名)\s*[:：]\s*【?([\u3400-\u9fff·]+)/)?.[1]
    if(!name && section>=0 && indent===child) name=line.match(/^([\u3400-\u9fff·]+)[:：]/)?.[1]
    if(!name && /^(?:身份与称谓|身份|种族形态)[:：]/.test(lines[i+1]??'')) {
      name=line.match(/^([\u3400-\u9fff]{2,5})(?:（[^）]+）)?[:：]$/)?.[1]
    }
    // 1_天鹏族大长老 · 鲲无极:   掌门_张霄云:   皇储大皇子_【轩辕磐安】:
    const pair=line.match(/^(?:\d+_)?([^:：_·，。]{1,18}?)(?:\s*_\s*|\s+·\s+|\s*[:：]\s*)([^:：（(\n]{2,48})(?:[:：（(]|$)/)
    if(!name && pair && role.test(pair[1])) {
      const value=pair[2].trim()
      name=value.match(/【([^【】]+)】$/)?.[1] ?? value.replace(/^【/,'')
    }
    if(name) name=name.replace(/^人族(?=..)/,'')
    if(name && personalName.test(name) && !/^(?:暂无|未知|不详|无名|未定|隐藏|无记载|永久废除)$/.test(name)) {
      people.add(name)
      current={name,indent}
    }
  }
  return people
}

function profileSites(body:string, spirit:boolean) {
  return [...body.matchAll(/^\s*(?:[-*]\s*)?\**(?:所在地点|常驻地点|常驻地|驻地|所属势力|所属区域|关联地点|所在区域|所属宗门|所在城池|居所|活动地点|所在地)\**\s*[:：]\s*([^\r\n（(。；]+)/gm)]
    .flatMap(m=>m[1].replace(/[【】*]/g,'').split(/[、，,/|]/))
    .map(s=>s.trim()).filter(s=>onMap(s.replace(/[·－]/g,'-'),spirit))
    .flatMap(s=>s.split(/[·－_-]/).map(part=>part.trim()).filter(Boolean))
}

// Unqualified names of these four institutions are the original mortal
// entries. The spirit-world versions have their own realm-qualified paths.
function onMap(path:string, spirit:boolean, spiritOnly=false) {
  if (/^(仙界|冥界|魔界)|天庭|监天塔|大爱盟/.test(path)) return false
  if (/^灵界/.test(path)) return spirit
  if (/^(凡界|中州|北原|北源|南疆|西漠|东荒|四海|东瀛)(?:[-_/]|$)/.test(path)) return !spirit
  if (spiritOnly) return spirit
  return !spirit || !/^(?:地点[-_])?(青丘国|玉清道宫|天命神教|神锻天宫)(?:[-_]|$)/.test(path)
}

const lineages=new Map(Object.entries({
  空幽烛龙:'无光幽渊',冥海玄龟:'玄溟水府',凶兽穷奇:'黑羽罪谷',穷奇一脉:'黑羽罪谷',
  饕餮一脉:'万壑饕渊',凶兽饕餮:'万壑饕渊',青鸾族:'青鸾百花城',
}))

export function mapRoster(entries:LorebookEntry[], landmarks:Map<string,Place>, spirit:boolean, bindings:ReturnType<typeof readMapBindings>) {
  const {characters,titled,groups}=bindings
  // #27 mixes place aliases with names. Some NPCs only have a title binding.
  const known=new Set([...characters.keys(),...groups.flatMap(g=>g.people),
    ...'张仇 张重阳 赵老三 张燕飞 低眉明王 曹蟒 雷震子 宸昭元皇 魔渊分身人屠 魔渊分身黑伤 魔渊分身血涡 白凤 沧青神牛 幻鳞吞天蟒'.split(' ')])
  const profiles:[string,string][]=[]
  const regions:[string,string][]=[]
  const site=(key:string)=>{
    const place=landmarks.get(spirit ? lineages.get(key) ?? key : key)
    return place?.major ? undefined : place
  }
  const resolve=(path:string)=>{
    const parts=path.split(/[-_]/)
    // A national character dossier does not identify which of seven cities.
    if (parts.at(-2)==='沧渊鲛国') return
    return site(parts.at(-1)??'') ?? site(parts.at(-2)??'')
  }
  for (const entry of entries) {
    const path=String(entry.comment??'').trim()
    if(entry.character) known.add(entry.character.trim())
    if(!onMap(path,spirit)) continue
    const parts=path.split(/[-_]/)
    const title=parts.pop() ?? ''
    const parent=parts.at(-1)
    const location=site(title)
    const target=parent==='中州' && title==='天剑山' ? site('天剑圣地') : location
    const parentSite=parent==='天剑山' && parts[0]==='中州' ? site('天剑圣地') : site(parent??'')
    const body=(entry.content??'').replace(/<%[\s\S]*?%>/g,'')
    const shared=/三杰|四霜将|四部众/.test(title) || body.includes('角色整合卡')
    const dossier=target ?? (shared ? parentSite : undefined)
    if(dossier) {
      const people=profilePeople(body,(name,key)=>{
        const posting=site(key)
        if(posting && posting!==dossier) regions.push([posting.name,name])
      })
      if(entry.character) people.add(entry.character)
      for(const name of people) {
        known.add(name)
        profiles.push([dossier.name,name])
      }
      continue
    }
    if(/试炼|秘境|事件|剧情/.test(title)) continue
    const explicit=body.match(/^\s*(?:[-*]\s*)?\**(?:姓名|人物姓名|角色名称)\**\s*[:：]\s*【?([\u3400-\u9fff·]+)/m)?.[1]
    const named=entry.character || explicit===title || (parentSite && (parts.length>1 || parent==='天命神教' || parent==='神锻天宫')) ||
      parent==='人物' || (spirit && parts[0]==='灵界' && (parts.length===1 || landmarks.get(parent??'')?.major))
    if(!named) continue
    const people=entry.character ? [entry.character] : title.split('/')[0].split(/[、&与]/).filter(n=>personalName.test(n))
    for(const name of people) known.add(name)
    if(parentSite && parent!=='沧渊鲛国') {
      for(const name of people) profiles.push([parentSite.name,name])
    } else {
      for(const key of profileSites(body,spirit)) {
        if(key==='飞灵圣盟' || key==='沧渊鲛国') continue
        const place=site(key)
        if(place) for(const name of people) profiles.push([place.name,name])
      }
    }
  }

  for(const [key,path] of titled) {
    if(!onMap(path,spirit) || landmarks.has(key) || /^(仙界|魔界|冥界)|天庭|监天塔|大爱盟/.test(key)) continue
    const place=resolve(path)
    if(!place) continue
    if(known.has(key)) regions.push([place.name,key])
    else landmarks.set(key,place)
  }
  for(const [name,path] of characters) {
    if(!onMap(path,spirit)) continue
    const place=resolve(path)
    if(place) profiles.push([place.name,name])
  }
  for(const {sect,spiritOnly,patterns,people} of groups) {
    if(!onMap(sect,spirit,spiritOnly) || sect.endsWith('沧渊鲛国')) continue
    const sites=patterns.map(site).filter(p=>p!==undefined)
    const fallback=resolve(sect)
    if(!sites.length && fallback) sites.push(fallback)
    for(const place of new Set(sites)) for(const name of people) regions.push([place.name,name])
  }
  return {known,profiles,regions}
}
