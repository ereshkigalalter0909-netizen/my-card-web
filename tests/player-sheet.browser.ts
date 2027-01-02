import { card } from '../src/card/state'
import { presetBuild, validBuild } from '../src/creation'
import type { Identity } from '../src/identity'
import { createCardChat, prepareOpening, appendAssistantReply } from '../src/sillytavern/chat'
import { parseBackup } from '../src/sillytavern/database'

export function testPlayerOpenings() {
  const profile: Identity = { name: '听雪客', gender: '女', age: 24, race: '人族', guise: '人族',
    appearance: '高髻白衣', route: '前世因果', bonds: [] }
  const build = presetBuild(20)
  build.stats.法力 = 180
  build.talents = ['丹鼎宗师', '至尊仙胎', '神秘小瓶']
  const chats = card.stories.flatMap(({ title, raw }, i) => {
    const base = raw.用户面板 as { 生命: number; 灵力: number; 当前状态: string[] }
    return [profile, { ...profile, build }].map(identity => {
      const mode = identity.build ? '简单' : '全员恶仙'
      const preview = prepareOpening(i, mode, identity.name, identity)
      const chat = createCardChat(i, mode, identity.name, identity)
      const player = chat.messages[0].variablesAfter.state.用户面板
      if (!validBuild(chat.identity!.build!, mode) || Object.keys(player.先天属性!).length !== 7 ||
          player.天赋神通?.length !== (identity.build ? 3 : 0) ||
          JSON.stringify(preview.data.state.用户面板) !== JSON.stringify(player) ||
          JSON.stringify(player.当前状态) !== JSON.stringify(base.当前状态)) throw Error(title + '首层预设')
      for (const [value, cap, ratio] of [[player.生命, player.生命上限!, base.生命], [player.灵力, player.灵力上限!, base.灵力]]) {
        if (value !== (ratio ? Math.max(1, Math.round(cap * ratio / 100)) : 0)) throw Error(title + '剩余比例')
      }
      return chat
    })
  })
  const start = chats.find(c => c.name === '失忆村医' && c.identity?.build?.talents.length)!
  const next = appendAssistantReply(start, 1,
    '<maintext>恢复。</maintext><vars>{"用户面板":{"法力":156,"当前生命":25,"伤势状态":"轻伤","天赋神通":[]}}</vars>',
    { title:'恢复', dice:1, action:0, before:start.variables.stats }, start.variables.stats)
  const p = next.variables.state.用户面板
  if (p.灵力 !== 156 || p.灵力上限 !== 180 || p.生命 !== 25 || p.天赋神通?.length !== 3 ||
    p.当前状态[0] !== '轻伤' || start.variables.state.用户面板.灵力 !== 9) throw Error('更新与快照隔离')
  return parseBackup(JSON.stringify({ version:1, exportedAt:1, lorebooks:[], presets:[], settings:[], chats:[...chats,next] })).chats.length
}
