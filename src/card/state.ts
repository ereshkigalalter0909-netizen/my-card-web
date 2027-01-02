/// <reference types="vite/client" />
import rawCard from './openings.json?raw'
import { statNames } from '../creation'
import { normalizePlayerPatch } from '../playerVariables'
import { goods } from '../demoContent'
import { daoStates, isRecord, isStats, type Stats, type RealmLayer } from '../session'
import type { ZhutianGameState } from '../gameState'
import { deepMerge } from '../sillytavern/stream-parser'
import { herbKind, type ItemLocks } from '../alchemy'
import { itemDescription } from '../catalog'

type Fields = Record<string, unknown>
export const card: { name: string; bookName: string; introduction: string; initial: Fields; stories: { title: string; text: string; raw: Fields }[] } = JSON.parse(rawCard)
export const cardBookId = 'zhutian-3.8'
export const wavePresetId = 'wave-1228-sexuelle'
export const wavePresetName = '我即浪潮-1228-sexuelle'
const obj = (value: unknown): Fields => isRecord(value) ? value : {}
const str = (v: unknown, fallback = '无') => typeof v === 'string' || typeof v === 'number' ? String(v) : fallback
const num = (v: unknown) => Number.isFinite(Number(v)) ? Number(v) : 0
function rows(value: unknown) {
  return Object.entries(Array.isArray(value) ? value : obj(value)).map(([key, v]) => ({
    name: str(obj(v).名称 ?? (Array.isArray(value) ? obj(v).姓名 : undefined), Array.isArray(value) ? str(v, key) : key), data: obj(v),
  }))
}
const names = (value: unknown) => typeof value === 'string' ? [value] : rows(value).map(row => row.name)
const line = (value: unknown) => names(value).join('、')

export function openingData(index: number, name: string) {
  const story = card.stories[index]
  const replace = (s: string) => s.replace(/\{\{user\}\}/gi, () => name)
  const raw = JSON.parse(JSON.stringify(story.raw ?? card.initial), (_, v) => typeof v === 'string' ? replace(v) : v)
  return { title: story.title, text: replace(story.text), raw: raw as Fields }
}

// Preserve the card's native dictionaries for the model and snapshots. Project a typed
// view for existing panels instead of converting dictionaries to arrays in storage.
export function projectCard(raw: Fields, stats: Stats, dao: number): ZhutianGameState {
  const w = obj(raw.世界定位), p = obj(raw.用户面板), shop = obj(raw.MudShooter的小卖部)
  const flags = obj(raw.剧情标记), sect = obj(raw.宗门面板), gear = obj(p.法宝), arts = obj(p.功法)
  const realm = str(w.当前界域, '凡界') as RealmLayer
  const people = obj(raw.角色面板)
  const bag = rows(p.持有物品).map(({name, data}) => ({
    名称: name, 数量: num(data.数量 ?? 1), 品阶: str(data.品阶 ?? data.品级), 效用: itemDescription(data) || '无', 类型: herbKind(name, data) ?? str(data.类型),
  })).filter(item => item.数量 > 0)
  const tasks = (v: unknown) => rows(v).map(({name, data}) => ({
    标题: name, 提示: str(data.提示), 奖励: str(data.成功奖励), 惩罚: str(data.失败惩罚),
    状态: data.状态 === '已完成' ? '已完成' as const : '进行中' as const,
  }))
  const art = str(obj(arts.主修功法).名称, str(arts.主修功法))
  return {
    世界定位: {
      当前界域: realm, 当前大域: str(w.当前大域), 当前区域: str(w.当前区域), 当前场景: str(w.当前场景),
      场景类型: str(w.场景类型), 时间: str(w.时间), 当前事件: line(w.当前事件), 当前劫难: line(w.当前劫难) || null,
      区域人物: rows(w.区域人物).map(({name, data}) => ({ 姓名: name, 身份: str(data.身份), 当前位置: str(data.当前位置), 状态: str(data.状态) })),
    },
    用户面板: {
      姓名: str(p.姓名), 所属势力: str(p.所属势力), 修为境界: str(p.修为境界), 修炼进度: stats.progress,
      生命: stats.health, 灵力: stats.spirit, 证道状态: daoStates[dao], 当前状态: names(p.当前状态),
      修炼天资: str(p.修炼天资, ''), 天赋神通: names(p.天赋神通),
      先天属性: Object.fromEntries(statNames.filter(k => Number.isFinite(obj(p.先天属性)[k])).map(k => [k, num(obj(p.先天属性)[k])])),
      生命上限: num(p.生命上限 ?? 100), 灵力上限: num(p.灵力上限 ?? 100),
      特殊体质: line(p.特殊体质), 血脉: line(p.特殊血脉), 气运: num(shop.气运值),
      主修功法: art.startsWith('无') ? [] : [art], 辅修功法: names(arts.辅修功法), 神通: names(p.神通), 百艺技艺: names(p.技艺),
      本命法宝: str(obj(gear.本命法宝).名称, str(gear.本命法宝)), 装备栏: names(gear.装备栏), 辅助法宝: names(gear.辅助法宝),
      背包: {
        丹药: bag.filter(x => x.类型 === '丹药'), 材料: bag.filter(x => ['材料','草药','灵药'].includes(x.类型)),
        红尘杂物: bag.filter(x => !['丹药','材料','草药','灵药'].includes(x.类型)).map(x => ({...x, 描述: x.效用})),
        未装备法宝: rows(gear.未装备法宝).map(({name, data}) => ({ 名称: name, 品阶: str(data.品阶 ?? data.品级), 效用: itemDescription(data) || '无' })),
      },
    },
    蛊: rows(raw.蛊).map(({name, data}) => ({ 名称: name, 品阶: str(data.品阶), 作用: str(data.作用), 状态: str(data.状态) })),
    灵兽面板: rows(raw.灵兽面板).map(({name, data}) => ({
      名称: name, 类型: str(data.类型, str(data.介绍).includes('仙僵') ? '本命仙僵' : '契约灵兽') as ZhutianGameState['灵兽面板'][number]['类型'], 品阶: str(data.品阶),
      状态: str(data.状态), 神通: names(data.神通), 介绍: str(data.介绍),
    })),
    宗门面板: {
      是否解锁: !!sect.宗门名称 && sect.宗门名称 !== '未建立', 宗门名称: str(sect.宗门名称, '未建立'),
      诸天声望: num(sect.声望), 山门驻地: str(sect.驻地), 灵脉品阶: str(sect.灵脉品阶), 护山大阵: str(sect.护山大阵),
      挂职长老: names(sect.挂职长老), 门下弟子: names(sect.门下弟子),
    },
    MudShooter的小卖部: {
      已激活系统: str(shop.系统名称), 系统点数: stats.points,
      系统商城: goods.map(g => ({ id: g.id, 名称: g.name, 分类: g.category, 描述: g.description, 价格: g.price,
        品阶: g.id === 'iron' ? '二品' : '一品', 限购: g.id === 'art' ? '每条分支限购一次' : '不限购',
        可兑换: stats.points >= g.price && (g.id !== 'art' || !stats.learnedArt) })),
    },
    剧情标记: {
      天命主线: tasks(shop.主线任务), 红尘支线: tasks(shop.支线任务), 当前剧情总结: str(flags.剧情总结), 近期纪要: names(flags.近期纪要),
      大道编年史: Array.isArray(flags.大道编年史) ? flags.大道编年史.map(v => ({ 时间: str(obj(v).时间, ''), 事件: str(obj(v).事件 ?? v) })) : [],
    },
    在场人物: rows(raw.在场人物).map(({name, data}) => ({
      性别: str(data.性别 || obj(people[name]).性别, '') || undefined,
      身份: str(data.身份 || data.职业 || data.职务 || data.称谓 || obj(people[name]).身份 || obj(people[name]).职业, '') || undefined,
      姓名: name, 境界: str(data.境界 ?? obj(people[name]).境界), 当前状态: str(data.当前状态), 对玩家态度: str(data.对玩家态度),
      威胁等级: str(data.威胁等级) as ZhutianGameState['在场人物'][number]['威胁等级'], 隐藏动机: str(data.隐藏动机),
    })),
    角色面板: rows(people).map(({name, data}) => ({
      姓名: name, 好感度: num(data.好感度), 境界: str(data.境界), 所在界域: str(data.所在界域, realm) as RealmLayer,
      关系阶段: str(data.关系阶段), 当前服装: str(data.服装), 羁绊记忆: names(data.羁绊记忆),
    })),
  }
}

// Read catalog facts from the same native dictionaries used in the prompt.
export function cardCatalog(raw: Fields) {
  const player = obj(raw.用户面板)
  const arts = obj(player.功法), gear = obj(player.法宝)
  const detail = (item: Fields) => ['境界', '法宝介绍', '特效', '作用', '描述', '介绍', '器灵', '必杀技']
    .filter(key => item[key] && item[key] !== '无')
    .map(key => key + ' · ' + str(item[key])).join('。') || '暂无详细记载。'
  function group(label: string, value: unknown) {
    return rows(value).filter(row => !row.name.startsWith('无')).map(({ name, data }) =>
      [label, name, detail(data), str(data.品阶 ?? data.品级 ?? data.境界, '未定')])
  }
  return {
    arts: [
      ...group('本命功法', [arts.主修功法].filter(Boolean)),
      ...group('辅修功法', arts.辅修功法), ...group('神通', player.神通), ...group('百艺技艺', player.技艺),
      ...group('装备栏', gear.装备栏), ...group('辅助法宝', gear.辅助法宝),
    ],
  }
}

export function cardValues(raw: Fields, before: Stats, patch: Fields = {}, locked?: ItemLocks) {
  const { state, stats, ...flat } = patch
  if ((state !== undefined && !isRecord(state)) || (stats !== undefined && !isRecord(stats))) return null
  const edits = deepMerge(obj(state), flat)
  if (isRecord(edits.用户面板)) edits.用户面板 = normalizePlayerPatch(edits.用户面板)
  // The companion roster belongs to the player, outside model-editable card data.
  delete edits.companions
  delete edits.随行角色
  const numbers: Fields = { ...obj(stats) }
  for (const key of Object.keys(before)) if (Object.hasOwn(edits, key)) {
    numbers[key] = edits[key]
    delete edits[key]
  }
  const cardData = deepMerge(raw, edits)
  if (isRecord(cardData.在场人物)) {
    for (const [name, person] of Object.entries(cardData.在场人物)) {
      if (person == null) delete cardData.在场人物[name]
    }
  }
  const p = cardData.用户面板, shop = cardData.MudShooter的小卖部
  if (!isRecord(p) || !isRecord(shop) || !isRecord(cardData.世界定位)) return null
  const bag = obj(p.持有物品)
  // Protect just the batch's entries, including the legacy numeric mirrors.
  if (locked) {
    if (!isRecord(p.持有物品)) return null
    for (const [name, item] of Object.entries(locked)) {
      if (item) bag[name] = structuredClone(item)
      else delete bag[name]
    }
  }
  for (const [key, name, type] of [['pills','回灵丹','丹药'],['iron','青纹玄铁','材料'],['charms','避厄朱印','杂物']] as const) {
    if (Object.hasOwn(numbers, key) && !(locked && Object.hasOwn(locked, name))) {
      if (numbers[key] !== before[key] || bag[name]) {
        bag[name] = { 类型: type, ...obj(bag[name]), 数量: numbers[key] }
        p.持有物品 = bag
      }
    } else numbers[key] = num(obj(bag[name]).数量)
  }
  const next = { ...before, health: p.生命, spirit: p.灵力, progress: p.修炼进度, points: shop.系统点数, ...numbers }
  if (!isStats(next) || (!obj(raw.用户面板).先天属性 && (next.health>100 || next.spirit>100))) return null
  Object.assign(p, { 生命: next.health, 灵力: next.spirit, 修炼进度: next.progress })
  shop.系统点数 = next.points
  const dao = Math.max(0, daoStates.findIndex(v => v === p.证道))
  return { cardData, stats: next, dao, state: projectCard(cardData, next, dao) }
}
