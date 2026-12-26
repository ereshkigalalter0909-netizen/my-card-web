import type { LorebookEntry } from './sillytavern/importer'
import type { ZhutianGameState } from './gameState'
import type { Place } from './atlas'
import { mortalNames } from './codex.ts'

type Source = '在场' | '存档' | '人物志' | '区域关联' | '事件'
export type Association = { place: Place; source: Source }
export type AtlasIndex = {
  byPerson: Map<string, Association[]>
  variants: Map<string, string>
  landmarks: Map<string, Place>
}

// Only read quoted data from the known declarations. Opening the atlas must not
// run a worldbook script, trigger a story event, or write into the save.
function pairs(text: string, key: string) {
  const block = text.match(new RegExp('\\b' + key + '\\s*=\\s*\\{([^}]*)\\}'))?.[1] ?? ''
  const result = new Map<string,string>()
  // A ternary's colon separates two paths, not a character and a path.
  // Read both literal branches only when they refer to the same profile.
  const fields=/(?:^|,)\s*['"]([^'"\r\n]+)['"]\s*:\s*(?:[\w$]+\s*\?\s*['"]([^'"\r\n]+)['"]\s*:\s*)?['"]([^'"\r\n]+)['"]/g
  for (const [,k,alternate,v] of block.matchAll(fields)) {
    if(alternate && alternate!==v && alternate.replace(/([-_])新([^_-]+)$/, '$1$2')!==v) continue
    result.set(k,v)
  }
  return result
}
function names(text = '') {
  return [...text.matchAll(/['"]([^'"\r\n]+)['"]/g)].map(m=>m[1])
}

const alternatives: Record<string,string> = {
  中州:'中州神陆',东荒:'东荒妖域',南疆西星:'西星山村',大雍:'天启城',北源:'北原',
  王家:'北原王家',北境主城:'凛极神垣',天家祖宅:'凛极神垣',天家:'凛极神垣',归墟:'归墟魔渊',
  百花谷:'合欢宗',红尘万丈楼:'合欢宗',
  龙门大典:'登仙台',张家:'张家城',绝壁之渊:'西星山村',
  张家商队:'张家城',万尸葬仙渊:'阴罗宗',万尸渊:'阴罗宗',深渊漩涡:'深渊龙宫',
  九龙拉棺:'九龙葬仙陵',紫禁城:'天启城',倒悬龙阁:'龙眼据点',白虎圣地:'白虎都城',
}
const spiritAliases: Record<string,string> = {
  颛顼:'颛顼大陆',皦辟:'皦辟大陆',皞荼:'皞荼大陆',南皋:'南皋大陆',钧天溟:'钧天溟海域',
  永霜死庭:'永霜死廷',紫极山:'紫霄仙府',云梦仙山:'玲珑绣阁',玉清山:'玉清道宫',云渺迷林:'神农谷',
  大夏皇朝:'斟鄩城',大夏皇都:'斟鄩城',洛水星渊:'帝丘城',
  青丘国:'涂山王庭',九霄天顶:'迦楼罗天',
  后山剑坟:'葬剑峰',归墟海崖:'归墟玄崖',龟龙真灵古墓:'归墟玄崖',先天风眼:'归风渊',
  镇煞渊:'伏魔井',雾隐桃源:'栖桃村',烛阴祖殿:'断流时光隙',血枫枯林:'幽冥血枫谷',
  朝海白玉阶:'潮汐皇城·海上',泣月洗髓池:'潮汐皇城',暗潮市:'千帆蜃市城',
  九渊淬雷海坛:'怒涛蛟渊城',血骨演武渊:'怒涛蛟渊城',寂海试炼窟:'镇渊寒溟城',
  巨贝造舟坞:'天绡织梦城',蜃珠鉴器阁:'天绡织梦城',迷雾蜃镜海:'幻音歌魅城',
  听潮密阁:'幻音歌魅城',净魂碧潭:'泣珠丹华城',玉泪丹阁:'泣珠丹华城',
  飞灵圣盟:'天鹏圣城',雷鸣高原:'紫霄雷城',太古地渊:'冥翎渊',
  沧渊鲛国:'潮汐皇城',潮汐皇城上城:'潮汐皇城·海上',潮汐皇城海上:'潮汐皇城·海上',
}

// Some spirit profiles are grouped by lineage, with no city in their title.
const spiritGroups: Record<string,string> = {
  永霜死廷:'燕北冥 玄晦 陆沉霜 白挽月 刑骨',无光幽渊:'烛九歌',太和山:'宋念卿 芸生 殷长风',
  天剑山:'苏媚儿 勿忘 柳白衣 梦涵',天命神教:'叶非凡',
  玲珑绣阁:'云纤纤 林微月',青阳城:'柳如龙 柳飞絮 姚清 姚江雪',玉清道宫:'姚江雪 李白狮',
  神农谷:'苏青檀',玄蛇鬼沼:'墨素璃 墨绯璃',千丝偶冢:'桑络',锁兵古陵:'申屠狰',醉红尘古阙:'秦红绡',
  玄羽遗天境:'商瑶瑟',栖桃村:'赵琰',紫霄仙府:'齐道衡 崔寒玉',帝丘城:'袁天罡 西陵星璇',
  迦楼罗天:'羽洛',斟鄩城:'袁天罡 轩辕梦凰',霸下城:'楚岑',天师府:'张玄宸 张绾灵',
  黑羽罪谷:'厉桀 墨枭 苍钺 夜翎',万壑饕渊:'吞渊 酥娘',
  天鹏圣城:'叶擎天 叶白魁',紫霄雷城:'雷狱',青鸾百花城:'陆云飞 陆燕池',焚天凰城:'赵焚天',五光天工城:'李化玉',
  潮汐皇城:'沧瑶光 沧清漪',怒涛蛟渊城:'亢玄戈 亢惊澜',天绡织梦城:'素锦娘',泣珠丹华城:'泠晚晴',
  千帆蜃市城:'海无涯',幻音歌魅城:'岑晚歌',镇渊寒溟城:'湛疏影',玄溟水府:'玄汐',
}

export function landmarksFor(places:Place[]) {
  const sites=new Map(places.map(p=>[p.name,p]))
  for (const [alias,name] of Object.entries(sites.has('颛顼大陆') ? spiritAliases : alternatives)) {
    const p=sites.get(name)
    if(p) sites.set(alias,p)
  }
  return sites
}
// Old saves and books still put these locations under 中州. Never fall back
// to that region for an immortal site. People can still have mortal ties.
const outsideMortalMap = (location:string) => /^(灵界|冥界|魔界|仙界)|天庭|监天塔|大爱盟/.test(location)

function findSite(text:string, landmarks:Map<string,Place>, major:boolean) {
  let found:Place|undefined, length=0
  for (const [key,p] of landmarks) {
    if (major===p.major && key.length>length && text.includes(key)) {
      found=p
      length=key.length
    }
  }
  return found
}

export function resolvePosition(parts:string[], landmarks:Map<string,Place>) {
  if (landmarks.has('颛顼大陆') ? parts.some(p=>/^(凡界|冥界|魔界|仙界)/.test(p)) : parts.some(outsideMortalMap)) return
  for (const major of [false,true]) for (const part of parts) {
    const match=findSite(part,landmarks,major)
    if (match) return match
  }
}

export function atlasIndex(places:Place[], entries:LorebookEntry[], state:ZhutianGameState, flags:Record<string,unknown>, leads: {sites:string[];people?:string[]}[]): AtlasIndex {
  const bodies=new Map(entries.map(e=>[String(e.comment ?? '').trim(),e.content]))
  const script=(title:string)=>bodies.get(title) ?? ''
  const events=script('世界事件触发器'), zones=script('区域加载'), cast=script('动态内容控制权')
  const aliases=pairs(cast,'NAME_ALIAS')
  const landmarks=landmarksFor(places)
  const spirit=landmarks.has('颛顼大陆')
  type Fallback = 'domain' | 'region'
  const candidates:{name:string;place:Place;source:Source;fallback?:Fallback}[]=[]
  const alias=(raw:string)=>aliases.get(raw.trim()) ?? raw.trim()
  const add=(site:string, raw:string, source:Source, fallback?:Fallback)=>{
    const place=landmarks.get(site)
    const name=alias(raw)
    // 苏青檀 belongs to 灵界. Mortal legends and legacy event bindings do not place her here.
    if(!spirit && (name==='苏青檀' || name==='新苏青檀')) return
    if (!place || !name || name==='无' || name==='四大仙僵' || landmarks.has(name)) return
    candidates.push({name,place,source,fallback})
  }

  // #27 includes sub-locations and actual people in the same dictionary.
  const titled=spirit ? new Map<string,string>() : pairs(zones,'SPECIAL_TITLE_MAP')
  const characters=pairs(cast,'CHAR_WI_MAP')
  const known=new Set([...characters.keys(),'张仇','张重阳'])
  for(const e of entries) if(e.character) known.add(e.character.trim())
  for (const [key,target] of titled) {
    const site=target.replace(/^(凡界|地点)[_-]/,'')
    const place=landmarks.get(site)
    if (!place || place.major || landmarks.has(key) || outsideMortalMap(key)) continue
    if (known.has(key)) continue
    landmarks.set(key,place)
  }

  const regional=new Map<string,string>()
  const w=state.世界定位
  if (w.当前界域===(spirit?'灵界':'凡界')) {
    const parts=[w.当前场景,w.当前区域,w.当前大域]
    const here=resolvePosition(parts,landmarks)
    if(here) for(const person of state.在场人物) add(here.name,person.姓名,'在场')
    for(const person of w.区域人物) {
      if (spirit ? /^(凡界|冥界|魔界|仙界)/.test(person.当前位置) : outsideMortalMap(person.当前位置)) continue
      const site=findSite(person.当前位置,landmarks,false) ?? findSite(person.当前位置,landmarks,true)
      if(site) add(site.name,person.姓名,'存档')
      else if(here) regional.set(person.姓名,here.region)
    }
  }

  if (spirit) {
    const profiles=entries.filter(e=>/^灵界(?:[-_]|$)/.test(String(e.comment??'')))
    const roster=profiles.map(e=>e.comment+' '+e.content).join('\n')
    for (const [site,names] of Object.entries(spiritGroups)) {
      for (const name of names.split(' ')) if(roster.includes(name)) add(site,name,'区域关联')
    }
    for (const e of profiles) {
      const path=String(e.comment??'').split(/[-_]/)
      const site=path.at(-2)
      if (site && e.character && !landmarks.get(site)?.major && site!=='沧渊鲛国') add(site,e.character,'人物志')
    }
  } else {
    // Location paths with a character suffix. Two-component paths also name
    // towns, sects and trials, so do not infer a person just from their format.
    for (const e of entries) {
      const path=String(e.comment??'').trim().split(/[-_]/)
      const title=path.pop() ?? ''
      const region=path[0]?.split('/')[0]
      if (!region || !/^(中州|北原|南疆|西漠|东荒|四海|东瀛|凡界|天命神教|神锻天宫)$/.test(region)) continue
      const site=path.at(-1)
      if (!site || /试炼|秘境|事件|剧情/.test(title)) continue
      const target=site==='天剑山' && region==='中州'?'天剑圣地':site
      if (e.character && !landmarks.get(target)?.major) add(target,e.character,'人物志')
      else if (path.length>1 || ['天命神教','神锻天宫'].includes(target)) {
        for (const n of title.split('/')[0].split('、')) add(target,n,'人物志')
      }
    }

    // #62 holds the actual regional cast bindings, including short-title NPCs.
    // Each record contains literal arrays. Never interpret arbitrary expressions.
    const zoneTable=cast.match(/\bzoneToChars\s*=\s*\[([\s\S]*?)\]\s*;/)?.[1] ?? ''
    for (const [row] of zoneTable.matchAll(/\{[^{}]*\}/g)) {
      if (/lingOnly["']?\s*:\s*true/.test(row)) continue
      const sect=row.match(/\bsect['"]?\s*:\s*['"]([^'"]+)['"]/)?.[1] ?? ''
      if (outsideMortalMap(sect)) continue
      const patterns=names(row.match(/\bpattern['"]?\s*:\s*\[([^\]]+)\]/)?.[1])
      const people=names(row.match(/\bchars['"]?\s*:\s*\[([^\]]+)\]/)?.[1])
      const sites=patterns.filter(p=>landmarks.has(p))
      if (!sites.length && landmarks.has(sect) && !landmarks.get(sect)?.major) sites.push(sect)
      for (const site of sites) for (const name of people) add(site,name,'区域关联')
    }
    for(const [key,target] of titled) {
      if (known.has(key)) add(target.replace(/^(凡界|地点)[_-]/,''),key,'区域关联')
    }
    for (const [sect,name] of pairs(events,'RECRUIT_MAP')) add(sect,name,'区域关联')
    for (const name of names(events.match(/\bALL_REPS\s*=\s*\[([^\]]+)\]/)?.[1])) add('登仙台',name,'事件')
    const competitors=pairs(events,'TOURNAMENT_CHAR_MAP')
    for(const [name,path] of competitors) {
      add('中州论道台',name,'事件')
      if(outsideMortalMap(path)) continue
      const site=path.split('-').at(-2)
      if(site) add(site,name,'事件')
    }
    for (const name of names(events.match(/\btournamentChars\s*=\s*\[([^\]]+)\]/)?.[1])) add('中州论道台',name,'事件')

    // Explicit named groups in location profiles, outside the NPC loader.
    const groups:[string,string,string[]][]=[
      ['中州-天剑山-苏媚儿','合欢宗',['苏媚儿']],
      ['南疆-古月阴荒','西星山村',['古月阴荒']],
      ['北原-薇薇','南疆',['薇薇']], ['北原-薇薇','中州神陆',['薇薇']],
      ['阴罗宗、四大仙僵、将臣、赢勾、旱魃、后卿','阴罗宗',['将臣','赢勾','旱魃','后卿']],
      ['北原-雪明城','雪明城',['天蝶']], ['北原-冽风关','冽风关',['天宁']],
      ['北原-素华剑宗','素华剑宗',['陆虚舟','裴清婉']],
      ['西漠-鎏沙梵天城','鎏沙梵天城',['昙鸾菩萨','敦煌王','妙成天']],
      ['西漠-烬漠城','烬漠城',['穆罕木德·阿兹尔','石苍','骆长风']],
      ['清和仙都','清和仙都',['上官晦月','青凝','云清','苍木']],
      ['东荒-天澜城','天澜城',['云沧澜','吕婉']],
      ['东荒-灵淼城','灵淼城',['敖戬','凌沧海']],
      ['东荒-青梧城','青梧城',['冷月如','苏玄舟']],
      ['东荒-安和城','安和城',['水千柔']],
    ]
    for (const [title,site,people] of groups) {
      const body=script(title)
      for (const name of people) if(body.includes(name)) add(site,name,'区域关联')
    }
    for (const [name,title] of characters) {
      if(outsideMortalMap(title)) continue
      const [domain,location]=title.split('-')
      if(landmarks.get(domain)?.kind==='R') add(landmarks.has(location)?location:domain,name,'区域关联','domain')
    }
  }
  for (const lead of leads) for (const site of lead.sites) {
    for (const name of lead.people ?? []) add(site,name,'事件')
  }
  for(const [name,region] of regional) add(region,name,'存档','region')

  // Resolve paired names before ranking locations, even if the 新 form appeared first.
  const identities=new Set([...known].map(alias))
  // A save or story branch may contain only the 新 spelling of a roster character.
  for(const name of mortalNames) identities.add(name)
  for(const {name} of candidates) identities.add(name)
  const variants=new Map<string,string>()
  for(const name of identities) {
    if(name.startsWith('新') && identities.has(name.slice(1))) variants.set(name.slice(1),name)
  }
  const byPerson=new Map<string,Association[]>()
  const dead=(name:string)=>String(flags[name+'_死亡'])==='true'
  for(const {name:raw,place,source,fallback} of candidates) {
    const name=raw.startsWith('新') && identities.has(raw.slice(1)) ? raw.slice(1) : raw
    const variant=variants.get(name)
    if(source!=='在场' && (dead(name) || (variant && dead(variant)))) continue
    const links=byPerson.get(name) ?? []
    if(fallback==='domain' && links.length) continue
    if(fallback==='region' && links.some(x=>x.place.region===place.name)) continue
    if(links.some(x=>x.place===place || x.source==='在场' || x.source==='存档')) continue
    links.push({place,source})
    byPerson.set(name,links)
  }
  return {byPerson,landmarks,variants}
}
