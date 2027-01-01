import type { ZhutianGameState } from './gameState'
import { profiles } from './codex.ts'
import { npcArtUrl, portraitOptions, scenePortraitName } from './linkedPortraits.ts'
import basics from './card/character-basics.json' with { type: 'json' }
import art from './card/npc-art.json' with { type: 'json' }

type ScenePerson = Pick<ZhutianGameState['在场人物'][number], '姓名' | '性别' | '身份'>
type Role = keyof typeof art
type Group = Partial<Record<'男' | '女' | '通用', string[]>>

// Keep the generic pool outside the named character and codex registries.
const reserved = new Set([...profiles.map(p => p.name), ...Object.keys(basics)])
const aliases: Record<string, Role> = {
  店铺掌柜: '商铺掌柜', 商店店主: '商铺掌柜', 商铺老板: '商铺掌柜', 商店老板: '商铺掌柜',
  老板娘: '商铺掌柜', 掌柜: '商铺掌柜', 店主: '商铺掌柜', 店员: '商铺伙计', 伙计: '商铺伙计',
  客栈老板娘: '客栈掌柜', 客栈老板: '客栈掌柜', 客栈店主: '客栈掌柜',
  酒楼老板: '酒楼掌柜', 酒楼店主: '酒楼掌柜', 酒楼伙计: '店小二', 客栈伙计: '店小二',
  小二: '店小二', 跑堂: '店小二', 丹铺掌柜: '丹药铺掌柜', 药铺掌柜: '丹药铺掌柜',
  拍卖行主持: '拍卖师', 拍卖行侍女: '拍卖行接待', 摊主: '散修摊主', 摆摊散修: '散修摊主',
  小贩: '街边小贩', 侍女: '青衣侍女', 丫鬟: '青衣侍女', 乡民: '村民', 村妇: '村民',
  同门男修: '同门修士', 同门女修: '同门修士', 同门弟子: '同门修士', 同名女修: '同门修士',
  外门弟子: '同门修士', 内门弟子: '同门修士', 同门师姐: '同门修士', 同门师兄: '同门修士',
  同门师妹: '同门修士', 同门师弟: '同门修士', 游历男修: '游历修士', 游历女修: '游历修士',
  游历散修: '游历修士', 守城士兵: '守城兵丁', 守城兵: '守城兵丁', 城门守卫: '守城兵丁',
  捕快: '巡街捕快', 郎中: '坐堂郎中', 说书人: '说书先生', 乞丐: '街头乞丐', 猎户: '山中猎户',
  水手: '船上水手', 巫女: '东瀛巫女', 丹师: '炼丹师', 符师: '制符师', 阵师: '阵法师',
}
const roles = [...Object.keys(art), ...Object.keys(aliases)].sort((a, b) => b.length - a.length)

function roleOf(label: string) {
  const title = label.replace(/\s/gu, '')
  const clean = title.replace(/[男女](?:性)?(?=掌柜|店主|伙计|摊主|弟子|修士|学子|管事|侍者)/gu, '')
  const match = roles.find(role => title.includes(role) || clean.includes(role))
  if (match) return aliases[match] ?? match as Role
}

function genderOf(label: string) {
  const female = /女|姑娘|小姐|师姐|师妹|婆婆|大娘|大婶|村妇|老板娘|丫鬟|夫人|少女|老妇|妇人|仙子/u.test(label)
  const male = /男|公子|少爷|师兄|师弟|老翁|老汉|大叔|大爷|少年|小哥|小厮|知客僧|和尚|店小二|^小二$/u.test(label)
  if (female && male) return '冲突'
  return female ? '女' : male ? '男' : undefined
}

export function npcPortrait(person: ScenePerson, opening: number): string | undefined {
  const name = person.姓名.trim()
  if (!name) return
  const labels = new Set([name, ...name.split(/[\s()（）【】·：:，,]+/u)])
  for (const label of labels) {
    const key = scenePortraitName(label)
    if (reserved.has(key) || portraitOptions(key).length) return
  }
  const identity = person.身份?.trim() ?? ''
  const role = roleOf(identity) ?? roleOf(name)
  if (!role) return
  const group: Group = art[role]
  const explicit = genderOf(person.性别 ?? '')
  const inferred = genderOf([name, identity].join(' ').trim())
  if (explicit === '冲突' || inferred === '冲突' || (explicit && inferred && explicit !== inferred)) return
  const sex = explicit ?? inferred
  // Old saves may only contain a title. Never guess between male and female sets.
  const files = sex ? group[sex] ?? group.通用 : group.通用 ?? (group.男 && group.女 ? undefined : group.男 ?? group.女)
  if (!files?.length) return
  let seed = opening
  for (const char of name) seed = (Math.imul(seed, 31) + char.charCodeAt(0)) >>> 0
  return npcArtUrl(files[seed % files.length])
}
