import type { Lorebook, LorebookEntry } from './sillytavern/importer'

export const genders = ['男', '女', '男生女相', '扶她']
export const races: Record<string, string> = {
  人族: '汇聚人道气运，立城邦、传道统。修行门路最广，气运深厚者万法难侵。',
  神族: '由人族蜕变而来，阴阳合一，肌肤隐有微光，世间极为少见。',
  魔族: '魔界原生族裔，相传源出浊元冥海。以精纯天地魔气修行，族中等级森严。',
  妖族: '灵兽、妖兽开智化形而成。血脉觉醒时，可悟得本命神通。',
  蛮族: '北原巨人的后裔，奉祖灵、刻图腾。狂化可换来巨力，也会逐渐丧失理智。',
  精灵: '诞自生命古树，寿元悠长，天生亲近灵气，长于疗愈。',
  魅魔族: '欲望法则的化身，擅长幻术，能潜入梦境、汲取阳气。',
  鬼修: '以冥界魂灵之身修行，能虚化避开刀兵，亦能吞噬魂魄。',
  域外天魔: '来自此方天地之外，可自行选择入世时显现的族相。',
}
export const ordinaryRaces = Object.keys(races).filter(r => r !== '域外天魔')
export const routes = ['前世因果', '域外天魔·破局之人'] as const
export const friends = ['柳飞絮','姚江雪','林微月']
const childhood = '你的青梅竹马，你们自幼一起长大。'
export const ties: Record<string,string> = {
  月姬: '你与月姬是换日教同僚，前世共同对抗司命玄（犼残魂），一同被封印。',
  柳飞絮: childhood, 姚江雪: childhood, 林微月: childhood,
  梦涵: '你与他一同被收入天剑山。',
  林清雪: '你治好了她的先天魂衰，如今她是你的侍女。',
  姬皓月: '你生于皇室，是他的长兄。',
  凰: '你外出时遇见了一个奇怪的人偶。',
  裴清婉: '你自幼由她抚养长大。',
  苏媚儿: '你与她一同在天剑山当卧底。',
  赵曦月: '你将她救出了万魔窟。',
  司命玄: '你与他是同生共死的兄弟。',
  邵神韵: '你与她同为世间最后一脉真龙血裔。',
}
import { physiques, powerInfo, validBuild, type Build } from './creation.ts'
export type Identity = {
  name: string
  gender: string
  appearance: string
  age: number
  race: string
  guise: string
  route: typeof routes[number]
  bonds: string[]
  build?: Build
}

export function validIdentity(value: unknown): value is Identity {
  if (!value || typeof value !== 'object') return false
  const p = value as Identity
  return (p.build===undefined || validBuild(p.build)) && typeof p.name === 'string' && !!p.name.trim() && p.name.length <= 24 &&
    genders.includes(p.gender) && typeof p.appearance === 'string' && !!p.appearance.trim() &&
    Number.isSafeInteger(p.age) && p.age > 0 && routes.includes(p.route) &&
    [p.race,p.guise].every(r => typeof r === 'string' && Object.hasOwn(races,r)) &&
    Array.isArray(p.bonds) && p.bonds.every(b => typeof b === 'string' && Object.hasOwn(ties,b)) &&
    (p.route === routes[1] ? p.race === '域外天魔' : ordinaryRaces.includes(p.race) && p.guise === p.race && !p.bonds.length)
}

export const identityBookId = 'save-identity'
export function outline(e: LorebookEntry) {
  const title = String(e.comment).replace(/\s/g,'')
  if (/^{{user}}[-－—]?新剧情大纲$/i.test(title)) return routes[1]
  if (/^{{user}}[-－—]?老剧情大纲$/i.test(title) || (Number(e.uid) === 128 && /^{{user}}$/i.test(title))) return routes[0]
}

// Freeze narrative effects with the character. Live values come from the current floor.
export function openingRules(p: Identity) {
  const b = p.build
  return [
    p.race === '域外天魔' && '相貌与能力均与' + p.guise + '无异。',
    '样貌穿着：' + p.appearance,
    ...p.bonds.map(key => key + '：' + ties[key].replaceAll('你们','二人').replaceAll('你', () => p.name)),
    '族相特性：' + races[p.guise],
    '初始衣着与关系可随剧情发展，当前状态以本档最新记录为准。',
    b && '魅力决定相貌评价和言辞可信度，力量影响角力，智力固定影响辨伪，体质和法力为生命与灵力上限，感知影响洞察。气运越高越易逢凶化吉，越低越多险阻，仅特殊事件可修改MudShooter的小卖部.气运值（0至100）。',
    b && '修炼天资：' + b.grade + '。按实际天资评价主角，不附加默认修炼加成。',
    b?.grade === '十绝体' && b.body && b.body + ' · ' + physiques[b.body],
    ...(b?.talents ?? []).map(k => k + ' · ' + powerInfo(k)!.text),
    b && '按情境体现上述天赋，数值以本轮结算为准，勿重复叠加。',
  ].filter(Boolean).join('\n')
}

export function booksForIdentity(books: Lorebook[], builtIn: string, p?: Identity, onlyOutline = false, rules?: string): Lorebook[] {
  if (!p) return books
  const content = [
    '【本档开局设定 · 优先遵循】',
    '【主控 · ' + p.name + '】' + [p.gender,p.race,p.age + '岁',p.route].join('，'),
    rules || openingRules(p),
  ].filter(Boolean).join('\n')
  const personal: Lorebook = {
    id: identityBookId, name: '本档 · 主控与故事背景', updatedAt: 0, recursiveScanning: false,
    entries: [{uid: 1, comment: '{{user}}', constant: true, role: 'system', position: 0, order: -20000, content}],
  }
  return [personal, ...books.filter(b => b.id !== identityBookId).map(book => {
    if (book.id !== builtIn) return book
    const entries = onlyOutline ? book.entries.filter(outline) : book.entries
    return {...book, entries: entries.map(entry => {
      const route = outline(entry)
      if (!route) return entry
      return {...entry, disable: route !== p.route, constant: true, useProbability: false,
        excluded: false, delayUntilRecursion: false, position: 0, order: -10000, role: 'system' as const}
    })}
  })]
}
