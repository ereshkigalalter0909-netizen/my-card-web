import type { ZhutianGameState } from './gameState'
import { bondedTreasureRow, catalogName } from './catalog.ts'

export function panelRows(state: ZhutianGameState, arts?: string[][], treasure = bondedTreasureRow(state.用户面板.本命法宝)): ReadonlyArray<ReadonlyArray<readonly string[]>> {
  const player = state.用户面板
  const [bondedArt, ...otherMainArts] = player.主修功法
  const quest = state.剧情标记
  const sect = state.宗门面板
  const bag = player.背包
  const bondedName = treasure && catalogName('法器鉴赏', treasure[1])
  const separateItem = (item: { 名称: string }) => !bondedName || catalogName('法器鉴赏', item.名称) !== bondedName
  return [
    arts ?? [
      ...(bondedArt ? [['本命功法', bondedArt, `${player.姓名}以此诀为修行根基，借吐纳收束灵息、稳固经脉。`, '黄阶上品']] : []),
      ...otherMainArts.map(name => ['主修功法', name, '调匀吐纳并收束周身灵息，精进后可稳固经脉。', '黄阶上品']),
      ...player.辅修功法.map(name => ['辅修功法', name, '静心守息，恢复灵台清明。', '已习得']),
      ...player.神通.map(name => ['神通', name, '引灵入剑，踏前半步，以剑意觅破绽。', '初窥门径']),
      ...player.百艺技艺.map(name => ['百艺技艺', name, '可在调查时辨别湿痕、灵息与人为留下的记号。', '入门']),
      ...player.装备栏.map(name => ['装备栏', name, name === '镇煞铜铃' ? '可辨一丈内的阴煞流向。' : '剑锋平直，仍留有试阵时的细小缺口。', '已装备']),
      ...player.辅助法宝.map(name => ['辅助法宝', name, '点燃后可照出地表残留的阴煞气机。', '下品法器']),
    ],
    [
      ...(treasure ? [treasure] : []),
      ...bag.丹药.map(item => ['丹药', item.名称, item.效用, item.品阶]),
      ...bag.材料.map(item => [item.类型 ?? '材料', item.名称, item.效用, item.品阶]),
      ...bag.未装备法宝.filter(separateItem).map(item => ['未装备法宝', item.名称, item.效用, item.品阶]),
      ...bag.红尘杂物.filter(separateItem).map(item => ['红尘杂物', item.名称, item.描述, item.品阶 ?? '信物']),
    ],
    state.蛊.map(item => [item.状态, item.名称, item.作用, item.品阶]),
    state.灵兽面板.map(item => [item.类型, item.名称, `${item.介绍} 神通「${item.神通.join('、')}」，当前${item.状态}。`, item.品阶]),
    [
      ['山门驻地', sect.山门驻地, `${sect.灵脉品阶}自地脉汇入驻地。护山大阵为「${sect.护山大阵}」。`, sect.是否解锁 ? '宗门已解锁' : '尚未建立宗门'],
      ...sect.挂职长老.map(name => ['挂职长老', name, '负责查验驻地的通行名册与内外巡防。', '驻地记录']),
      ...sect.门下弟子.map(name => ['门下弟子', name, '正在此地协助巡防及追查异动。', '在册']),
    ],
    [
      ...quest.天命主线.map(item => [`天命主线 · ${item.状态}`, item.标题, `${item.提示} 奖励 ${item.奖励}。惩罚 ${item.惩罚}。`, '主线']),
      ...quest.红尘支线.map(item => [`红尘支线 · ${item.状态}`, item.标题, `${item.提示} 奖励 ${item.奖励}。`, '支线']),
      ['当前剧情总结', state.世界定位.当前事件, quest.当前剧情总结, `纪要 ${quest.近期纪要.length} / 8`],
    ],
    [
      ...state.在场人物.map(person => [`在场 · ${person.威胁等级}`, person.姓名, `${person.境界}，${person.当前状态}，${person.对玩家态度}。隐情：${person.隐藏动机}`, state.世界定位.当前界域]),
      ...state.世界定位.区域人物.map(person => ['同域踪迹', person.姓名, `${person.身份}。当前位置：${person.当前位置}。状态：${person.状态}。`, state.世界定位.当前界域]),
    ],
  ]
}
