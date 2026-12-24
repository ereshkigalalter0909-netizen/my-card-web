import { isRecord } from '../session'
import type { MatchedEntry } from './lorebook-engine'
import { estimateTokens, type ContextRow } from './context-report'

type Scene = {
  data: Record<string, unknown>
  input: string
  previous: string
  mode: string
  bookId: string
}

const indirect: Record<number, [string, RegExp]> = {
  200: ['犼', /犼/],
  204: ['白鹿', /白鹿|苍鹿|玄鹿/],
  206: ['尸', /尸|僵|旱魃|陵墓|养尸地/],
  139: ['仙路篇·二-合体境', /合体/],
  228: ['蛊修系统', /蛊/],
}

// Keep an unfamiliar or extended chapter intact when a selection would cut to EOF.
const endings: Record<number, RegExp> = {
  8: /无任何陆地接壤。\s*$/,
  78: /饕餮（万壑饕渊）。\s*$/,
  85: /天道的法则封锁。\s*$/,
  165: /平滑转场。\s*$/,
  67: /(新的因果与交互！|由玩家自主决定下一站去向。)\s*$/,
}

const upper = /灵界|魔界|仙界|飞升|上界|跨界|诸天五界|炼虚|合体|大乘|渡劫|真仙|金仙|仙王|仙帝|天道|超脱/
const battle = /combat|battle|战斗|斗法|威胁|威慑|追杀|袭击|偷袭|杀意|出手|攻击|动手|交锋|斩杀|挥剑|迎战|拔剑|杀了|对峙|反击|防御|逃命|切磋|杀气|危机|攻来|杀来|剑气|雷劫|敌袭/

function populated(value: unknown) {
  return isRecord(value) || Array.isArray(value) ? Object.keys(value).length > 0 : !!value
}

// Work on rendered copies only. All scripts (including dice and character selection)
// have already executed. Unknown templates, imported books and unrecognised scenes pass through.
export function selectSceneContext(matches: MatchedEntry[], { data, input, previous, mode, bookId }: Scene) {
  const deferred: ContextRow[] = []
  const location = data.世界定位
  if (!isRecord(location) || !location.当前界域) return deferred
  const system = data.MudShooter的小卖部
  const actor = data.用户面板
  const status = [location.当前大域, location.当前区域, location.当前场景, location.场景类型,
    JSON.stringify(location.当前事件), JSON.stringify(location.当前劫难),
    isRecord(system) && (system.已激活系统 ?? system.系统名称),
    isRecord(actor) && (actor.修为境界 ?? actor.境界 ?? actor.修为), mode].join(' ')
  // Never treat the field name 威胁等级 itself as an attack, or a hidden motive as current intent.
  const nearby = Object.entries(isRecord(data.在场人物) || Array.isArray(data.在场人物) ? data.在场人物 : {})
    .map(([name,p])=>isRecord(p) ? [p.姓名 ?? name, p.境界, p.当前状态].join(' ') : String(p)).join(' ')
  const scene = [input, previous, status, nearby].join('\n')
  const fighting = battle.test(scene)
  const mortal = location.当前界域 === '凡界' && !upper.test(input + '\n' + status.replace(/跨界(震伤|重创)/g,'') + '\n' + nearby)
    && !/飞升|前往[灵魔仙]界|上界来人|炼虚|合体|大乘|真仙|金仙|仙王|仙帝/.test(previous)
  const gu = /蛊/.test(scene) || populated(data.蛊)

  matches.forEach((match, index) => {
    const { entry } = match
    if (match.bookId !== bookId || !entry.content?.trim() || entry.position === 7) return
    const id = Number(entry.uid)
    const name = String(entry.comment ?? '').trim()
    let content = entry.content
    function boundary(at: number) {
      if (id !== 67 || at < 0) return at
      const heading = content.slice(0,at).match(/(?:\n  )?# =+\n  # [一二三]、[^\n]+\n  # =+$/)
      return heading?.index ?? at
    }
    function cut(label: string, reason: string, start?: string, end?: string) {
      if (start && !end && endings[id] && !endings[id].test(content)) return
      const a = start ? boundary(content.indexOf(start)) : 0
      const b = end ? boundary(content.indexOf(end, a + 1)) : content.length
      if (a < 0 || b <= a) return
      deferred.push({name:label ? name + ' · ' + label : name, reason, tokens:estimateTokens(content.slice(a,b))})
      const separator = id === 67 && content[b] === '#' ? '\n  ' : ''
      content = content.slice(0,a) + separator + content.slice(b)
    }
    if (id === 2 && name === '变量列表' && /^---\s*<status_current_variable>[\s\S]*<\/status_current_variable>\s*$/.test(content)) {
      cut('', '当前状态已随网页变量完整发送')
    } else if (id === 26 && name === '[mvu_update]变量输出格式' &&
        content.trim().startsWith('变量输出格式:') && content.includes('<JSONPatch>') && content.trim().endsWith('</UpdateVariable>')) {
      cut('', '网页已指定变量输出格式')
    } else if (id === 130 && name === '[mvu_update]变量更新规则' && content.startsWith('变量更新规则:')) {
      // Cut in document order, while the next boundary still exists.
      if (!gu) cut('蛊', '无蛊虫或蛊修活动', '\n  蛊:\n', '\n  灵兽面板:')
      if (!populated(data.灵兽面板) && !/灵兽|妖兽|兽宠|驭兽|契约|宠物|驯服|孵化|坐骑|收服/.test(scene)) {
        cut('灵兽', '未携带或接触灵兽', '\n  灵兽面板:\n', '\n  宗门面板:')
      }
      if (!populated(data.宗门面板) && !/宗门|掌门|宗主|开宗|立派|立宗|收徒|门派|建宗/.test(scene)) {
        cut('宗门', '未涉及宗门经营', '\n  宗门面板:\n', '\n  MudShooter的小卖部:')
      }
    } else if (id === 8 && name === '地图' && mortal && content.startsWith('世界地理总览:')) {
      cut('灵、魔、仙界', '当前场景在凡界', '\n  灵界大陆板块总纲（中界·四陆拱一海）:')
    } else if (id === 78 && name === '苍玄界全局势力' && mortal && content.includes('诸天五界全局势力与核心人物锚点') && !content.includes('诸天五界时间线隔离律')) {
      cut('上界势力', '本轮无跨界互动', '\n  灵界（中位飞升界）:')
    } else if (id === 2188 && name === '境界战力总览' && mortal && content.startsWith('境界战力总览:')) {
      cut('高阶详解', '保留凡境、权重和境界换算', '\n  灵境篇:', '\n  蛊修境界与修仙境界战力换算体系:')
    } else if (id === 165 && name === '文风思考' && content.startsWith('### 苍玄界美学调色板') &&
        !fighting && !/文风|仿写|示例|示典|转场|特写|细写|详写/.test(input)) {
      cut('行文示典', '已保留文风规则', '\n#### 六、 行文示典（基准对齐）')
    } else if (id === 85 && name === '法宝' && content.startsWith('法宝等级体系:') && !fighting &&
        !/法宝|灵宝|宝物|兵器|法器|炼器|装备|武器|奖励|拍卖|交易|购买|宝箱|神器|飞剑|秘境|抽取|祭炼/.test(scene)) {
      cut('品阶详解', '未涉及战斗、法宝或获取物品', '\n  第一阶_基础器物:')
    } else if (id === 67 && name === '探索与赶路协议' && content.startsWith('探索与赶路协议:') && !fighting) {
      if (!/探索|赶路|前往|启程|出发|寻找|离开|赶往|进入|飞往|行进|御剑|传送|远行|巡查|寻路|探查/.test(scene)) {
        cut('赶路', '无出行意图', '\n  赶路与探索推进:', '\n  坊市与酒楼交互:')
      }
      if (!/坊市|街市|酒楼|客栈|店|交易|拍卖|购买|买|卖|城内|商会/.test(scene)) {
        cut('坊市', '未涉及坊市交互', '\n  坊市与酒楼交互:', '\n  休整与闭关保障:')
      }
      if (!/闭关|休整|休息|打坐|疗伤|修炼|突破|吐纳|调息|歇息|入定|养伤|睡/.test(scene)) {
        cut('休整', '未涉及闭关或休整', '\n  休整与闭关保障:')
      }
    } else if (match.depth > 0 && indirect[id]?.[0] === name && !indirect[id][1].test(scene) &&
        !(id === 228 && gu) && !(id === 139 && !mortal)) {
      cut('', '仅被其他条目间接提及')
    }
    if (content !== entry.content) matches[index] = {...match,entry:{...entry,content}}
  })
  return deferred
}
