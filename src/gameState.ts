import type { Stat } from './creation'
import { daoStates, initial, isRecord } from './session'
import { goods, openingWorlds, openings } from './demoContent'
import type { DaoState, RealmLayer, Stats } from './session'

type Material = { 名称: string; 数量: number; 品阶: string; 效用: string; 类型?: string }
type Equipment = Omit<Material, '数量'>
type Quest = { 标题: string; 提示: string; 奖励: string }
type ShopItem = { id: string; 名称: string; 分类: '功法神通' | '灵丹妙药' | '法宝蛊虫' | '气运特殊'; 品阶: string; 价格: number; 限购: string; 描述: string; 可兑换: boolean }

export interface ZhutianGameState {
  世界定位: { 当前界域: RealmLayer; 当前大域: string; 当前区域: string; 当前场景: string; 场景类型: string; 时间: string; 当前事件: string; 当前劫难: string | null; 区域人物: { 姓名: string; 身份: string; 当前位置: string; 状态: string }[] }
  用户面板: {
    姓名: string; 所属势力: string; 修为境界: string; 修炼进度: number; 生命: number; 灵力: number; 证道状态: DaoState
    修炼天资?: string; 天赋神通?: string[]; 先天属性?: Partial<Record<Stat, number>>; 生命上限?: number; 灵力上限?: number
    当前状态: string[]; 特殊体质: string; 血脉: string; 气运: number
    主修功法: string[]; 辅修功法: string[]; 神通: string[]; 百艺技艺: string[]; 本命法宝: string; 装备栏: string[]; 辅助法宝: string[]
    背包: { 丹药: Material[]; 材料: Material[]; 未装备法宝: Equipment[]; 红尘杂物: { 名称: string; 数量: number; 描述: string; 品阶?: string }[] }
  }
  蛊: { 名称: string; 品阶: string; 作用: string; 状态: string }[]
  灵兽面板: { 名称: string; 类型: '契约灵兽' | '本命仙僵' | '炼尸傀儡'; 品阶: string; 状态: string; 神通: string[]; 介绍: string }[]
  宗门面板: { 是否解锁: boolean; 宗门名称: string; 诸天声望: number; 山门驻地: string; 灵脉品阶: string; 护山大阵: string; 挂职长老: string[]; 门下弟子: string[] }
  "MudShooter的小卖部": { 已激活系统: string; 系统点数: number; 系统商城: ShopItem[] }
  剧情标记: {
    天命主线: (Quest & { 状态: '进行中' | '已完成' | '失败'; 惩罚: string })[]
    红尘支线: (Quest & { 状态: '进行中' | '已完成' })[]
    当前剧情总结: string; 近期纪要: string[]; 大道编年史: { 时间: string; 事件: string }[]
  }
  在场人物: { 姓名: string; 性别?: string; 身份?: string; 境界: string; 当前状态: string; 对玩家态度: string; 威胁等级: '无害' | '警惕' | '危险' | '绝命'; 隐藏动机: string }[]
  角色面板: { 姓名: string; 所在界域: RealmLayer; 境界: string; 好感度: number; 关系阶段: string; 当前服装: string; 羁绊记忆: string[] }[]
}

type StoryBeat = { id: number; parsed: { title: string; maintext: string; sum: string; action: number | null } }

export function projectState(opening: number, stats: Stats, floors: StoryBeat[], dao: DaoState): ZhutianGameState {
  const turns = floors.filter(floor => floor.parsed.action !== null)
  const world = openingWorlds[opening]
  const realm = openings[opening][1].split(' · ')[0] as RealmLayer
  const calamity = stats.health <= 50 && !stats.charms ? '阵煞侵脉' : null
  const latest = turns.at(-1)
  const time = '苍玄历4500年 春 三月初七 亥时'
  const ally = stats.affinity >= 22
  const discovered = turns.some(turn => turn.parsed.action === 0)
  const memory = opening === 0 ? '曾替沈青禾补过一盏巡夜灯。' : `${world.contact}曾提醒你在${world.route}停步。`
  const nearby = opening === 0 ? '宋砚' : '无名行脚客'
  return {
    世界定位: {
      当前界域: realm, 当前大域: world.domain, 当前区域: world.region, 当前场景: world.scene, 场景类型: world.kind,
      时间: time, 当前事件: latest?.parsed.title ?? world.clue, 当前劫难: calamity,
      区域人物: [{ 姓名: nearby, 身份: opening === 0 ? '外门弟子' : '行旅散修', 当前位置: opening === 0 ? '灵兽苑' : world.route, 状态: '尚未照面' }],
    },
    用户面板: {
      姓名: world.person, 所属势力: world.faction, 修为境界: stats.progress >= 100 ? '炼气四层' : '炼气三层',
      修炼进度: stats.progress, 生命: stats.health, 灵力: stats.spirit, 证道状态: dao,
      当前状态: calamity ? [calamity] : ['气息平稳'], 特殊体质: '凡骨', 血脉: '凡脉', 气运: 18 + (discovered ? 3 : 0),
      主修功法: [world.art], 辅修功法: stats.learnedArt ? ['听雪吐纳法', '归息篇'] : ['听雪吐纳法'],
      神通: ['惊鸿一剑'], 百艺技艺: [world.trade], 本命法宝: '寒铁长剑',
      装备栏: stats.bellEquipped ? ['寒铁长剑', '镇煞铜铃'] : ['寒铁长剑'], 辅助法宝: ['照骨灯'],
      背包: {
        丹药: [{ 名称: '回灵丹', 数量: stats.pills, 品阶: '一品', 效用: '恢复 12 点灵力。' }],
        材料: [{ 名称: '青纹玄铁', 数量: stats.iron, 品阶: '二品', 效用: '可用于修补兵刃。' }],
        未装备法宝: stats.bellEquipped ? [] : [{ 名称: '镇煞铜铃', 品阶: '下品法器', 效用: '辨一丈内的阴煞流向。' }],
        红尘杂物: [{ 名称: world.item, 数量: 1, 描述: `从${world.scene}取得，可交由${world.contact}辨认。` },
          ...(stats.charms ? [{ 名称: '避厄朱印', 数量: stats.charms, 描述: '携带时可压制阵煞警示。' }] : [])],
      },
    },
    蛊: [{ 名称: '听尘蛊', 品阶: '一品凡蛊', 作用: '借地面震动辨识足音。', 状态: '已炼化' }, { 名称: '照影蛊', 品阶: '三品灵蛊', 作用: '循残留气机还原一息前的光影。', 状态: '休养中' }],
    灵兽面板: [
      { 名称: world.companion, 类型: '契约灵兽', 品阶: '一阶', 状态: '平稳', 神通: ['寻踪'], 介绍: `在${world.region}结契，能循${world.clue}的残留灵息寻踪。` },
      { 名称: '铜衣尸', 类型: '本命仙僵', 品阶: '一阶', 状态: '封棺静养', 神通: ['铜衣护身'], 介绍: '沉眠于有禁制的乌木棺。' },
      { 名称: '巡山甲', 类型: '炼尸傀儡', 品阶: '一阶', 状态: '待命', 神通: ['追迹'], 介绍: '常用于搬运、追迹与巡查。' },
    ],
    宗门面板: {
      是否解锁: opening === 0 || discovered, 宗门名称: world.faction, 诸天声望: 18 + (discovered ? 5 : 0),
      山门驻地: world.region, 灵脉品阶: opening === 0 ? '三品青云灵脉' : '一品残脉', 护山大阵: opening === 0 ? '两仪藏锋' : '锁迹旧阵',
      挂职长老: [opening === 0 ? '许照庭' : world.contact], 门下弟子: [world.contact, nearby],
    },
    "MudShooter的小卖部": { 已激活系统: world.system, 系统点数: stats.points, 系统商城: goods.map(good => ({
      id: good.id, 名称: good.name, 分类: good.category, 品阶: good.id === 'iron' ? '二品' : '一品',
      价格: good.price, 限购: good.id === 'art' ? '每条分支限购一次' : '不限购', 描述: good.description,
      可兑换: stats.points >= good.price && (good.id !== 'art' || !stats.learnedArt),
    })) },
    剧情标记: {
      天命主线: [{ 标题: `查明${world.scene}异动`, 状态: discovered ? '已完成' : '进行中', 提示: `探查${world.clue}。`, 奖励: '气运 3 · 声望 5', 惩罚: '错失追查时机' }],
      红尘支线: [{ 标题: `问清${world.item}来历`, 状态: ally ? '已完成' : '进行中', 提示: `与${world.contact}交谈。`, 奖励: '好感与源点' }],
      当前剧情总结: floors.at(-1)?.parsed.sum ?? '',
      近期纪要: floors.slice(-8).map(floor => floor.parsed.maintext),
      大道编年史: [{ 时间: time, 事件: `初至${world.scene}。 ` }, ...turns.map(turn => ({ 时间: `楼层记录 · ${turn.id}`, 事件: turn.parsed.title }))],
    },
    在场人物: [{ 姓名: world.contact, 境界: '炼气五层', 当前状态: '留意四周', 对玩家态度: ally ? '愿意相助' : '有所保留', 威胁等级: '警惕', 隐藏动机: opening === 0 ? '想保住被替换的值夜名单。' : `希望你先查明${world.clue}，免得惊动${world.route}的人。` }],
    角色面板: [{ 姓名: world.contact, 所在界域: realm, 境界: '炼气五层', 好感度: stats.affinity, 关系阶段: ally ? '相识' : '初识', 当前服装: opening === 0 ? '青衫披蓑' : '灰布外袍', 羁绊记忆: ally ? [memory, `曾与你谈及${world.clue}。`] : [memory] }],
  }
}

// Check nested panel data before replacing the database. Arrays can be empty
// (e.g. after equipping an item); only their element shape is fixed.
const stateShape = projectState(0, initial, [{
  id: -1, parsed: { title: '', maintext: '', sum: '', action: null },
}], daoStates[0])

function matchesShape(value: unknown, sample: unknown): boolean {
  if (sample === null) return value === null || typeof value === 'string'
  if (Array.isArray(sample)) return Array.isArray(value) && value.every(item => matchesShape(item, sample[0]))
  if (isRecord(sample)) return isRecord(value) && Object.entries(sample).every(([k, v]) => matchesShape(value[k], v))
  return typeof value === typeof sample
}

export function isGameState(value: unknown): value is ZhutianGameState {
  return matchesShape(value, stateShape)
}
