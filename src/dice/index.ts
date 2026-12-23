import type { DifficultyLevel } from '../session'
import type { LorebookEntry } from '../sillytavern/importer'
import { easyPrompt, easyRoll } from './easy.js'
import { adaptivePrompt, adaptiveRoll } from './adaptive.js'

const modes = { 简单: 'easy', 困难: 'hard', 真实修仙: 'realistic', 全员恶仙: 'evil' } as const
const titles = { 简单: '简单难度', 困难: '困难难度', 真实修仙: '真实修仙难度', 全员恶仙: '恶仙难度' }

function cotMode(title: string): DifficultyLevel | undefined {
  const name = title.replace(/\s/g, '').toLowerCase()
  if (/^(宝宝|简单)难度cot/.test(name)) return '简单'
  if (/^困难难度cot/.test(name)) return '困难'
  if (/^cot2真实难度专属/.test(name)) return '真实修仙'
  if (/^cot2全员恶仙/.test(name)) return '全员恶仙'
}

// Resolve on a copy for each save. The original offline card only has a generic
// low-difficulty template, so prefer the published dedicated entries whenever present.
export function forDifficulty(entries: LorebookEntry[], difficulty: DifficultyLevel) {
  const pick = entries.find(e => cotMode(String(e.comment)) === difficulty)
    ?? (difficulty === '简单' || difficulty === '困难'
      ? entries.find(e => /^cot\s*1\s*较为温和版/i.test(String(e.comment))) : undefined)
  return entries.map(entry => {
    const name = String(entry.comment).trim()
    const cot = cotMode(name) || /^cot\s*1\s*较为温和版/i.test(name)
    if (!cot && !Object.values(titles).some(prefix => name.startsWith(prefix))) return entry
    const active = cot ? entry === pick : name.startsWith(titles[difficulty])
    return { ...entry, disable: !active, constant: true, excluded: false, useProbability: false,
      delayUntilRecursion: false, ...(cot ? { difficultyCot: true, position: 4 } : {}) }
  })
}

export function adjudicate(difficulty: DifficultyLevel, input: string, data: Record<string, unknown>, reroll = false) {
  const source = reroll ? 'regenerate' : 'normal'
  const mode = modes[difficulty]
  const npc = mode === 'easy' ? undefined : adaptiveRoll(input, source, mode, data)
  const roll = npc ?? easyRoll(input, source)
  const prompt = npc ? adaptivePrompt(npc) : easyPrompt(roll) +
    (roll.shouldBypass ? '' : '\n宝宝模式本轮固定为100点大成功。')
  const tier = npc?.playerTier ?? (roll.shouldBypass ? '免检' : '大成功')
  const label = roll.shouldBypass ? '免判定 · ' + roll.exemptReason :
    ['天道骰 ' + roll.rollResult + ' / 100', tier, npc?.npcRoll ? '对手 ' + npc.npcRoll + ' · ' + npc.clashSummary : ''].filter(Boolean).join(' · ')
  const player = data.用户面板 as Record<string, unknown> | undefined
  const present = data.在场人物
  const names = Array.isArray(present) ? present.map(p => p?.姓名 ?? p) : Object.keys(present ?? {}).filter(k => !k.startsWith('$'))
  const fields: Record<string, string> = {
    curAction: roll.actionSummary.replace(/[{}<>]/g, ''), curRoll: String(roll.rollResult ?? '免检'),
    curBand: roll.rollBand, curPlayerTier: tier, curMode: roll.protocolMode, curIntent: roll.intentType,
    curNpcRoll: String(npc?.npcRoll ?? ''), curNpcTier: npc?.npcTier ?? '', curNpcOut: npc?.npcOutcome ?? '免投',
    curClash: npc?.clashSummary ?? '', curDiffLabel: difficulty, curDiff: mode,
    userRealm: String(player?.修为境界 ?? '凡人'), userHp: String(player?.生命 ?? 100), userMp: String(player?.灵力 ?? 100),
    presentStr: names.join('、') || '无（空场/暗处窥伺）', exemptReason: roll.exemptReason ?? '',
  }
  // Some adapters drop trailing system messages or omit tool descriptions.
  // Keep the authoritative raw values with this action, without rolling again.
  const receipt = roll.shouldBypass ? undefined : [
    '【本轮已掷骰 · ' + roll.protocolMode + '】',
    (roll.protocolMode === 'system_selection' ? '抽取骰 = ' : '玩家原始骰：') + roll.rollResult + ' 点（' + tier + '）',
    npc?.npcRoll ? '对手原始骰：' + npc.npcRoll + ' 点（' + npc.npcTier + '）' : '',
    '以上为本轮唯一原始点数，按当前难度规则结算，禁止补掷或沿用旧骰。正文不显示骰点。',
  ].filter(Boolean).join('\n')
  return { prompt, receipt, label, fields, dice: { ...roll, difficulty: mode, playerTier: tier }, value: roll.rollResult ?? 0 }
}

// Only interpolate known data. Never execute code from a published Tavern template.
export function renderRule(text: string, fields: Record<string, string>) {
  const evil = fields.curDiff === 'evil'
  const flags: Record<string, boolean> = {
    _isEvil37: evil, curClash: !!fields.curClash, shouldBypass: fields.curRoll === '免检', hasNpcRoll: !!fields.curNpcRoll,
  }
  const stack: { active: boolean; taken: boolean }[] = []
  const output = text.replace(/<%([\s\S]*?)%>|[^<]+|</g, (original, code?: string) => {
    const expr = code?.trim().replace(/^[-=_]\s*/, '').replace(/\s*_$/, '').trim()
    const condition = expr?.match(/^(}\s*else\s+)?if\s*\((.*)\)\s*\{$/)
    if (condition) {
      const key = condition[2].trim()
      const mode = key.match(/^curMode\s*===\s*'(\w+)'$/)
      if (!mode && !Object.hasOwn(flags, key)) return original
      const matched = mode ? fields.curMode === mode[1] : flags[key]
      const previous = condition[1] ? stack.pop() : undefined
      stack.push({ active: !previous?.taken && matched, taken: !!previous?.taken || matched })
      return ''
    }
    if (expr === '}' && stack.length) {
      stack.pop()
      return ''
    }
    if (expr === '} else {' && stack.length) {
      const branch = stack.at(-1)!
      branch.active = !branch.taken
      branch.taken = true
      return ''
    }
    if (stack.some(branch => !branch.active)) return ''
    if (!expr) return original
    if (Object.hasOwn(fields, expr)) return fields[expr]
    if (expr.startsWith('curPlayerTier ?')) return fields.curPlayerTier + ' · '
    if (expr.startsWith('curNpcRoll !==')) return fields.curNpcRoll
      ? fields.curNpcRoll + '点 · ' + (expr.includes('curNpcTier') ? fields.curNpcTier + ' · ' : '') : ''
    const version = expr.match(/^_isEvil37\s*\?\s*'(v[\d.]+)'\s*:\s*'(v[\d.]+)'$/)
    if (version) return version[evil ? 1 : 2]
    // Only discard preambles already resolved by the built-in bindings.
    if (/^var (safeGet = function|_diff37 = String)/.test(expr) && expr.includes('getvar(')) return ''
    return original
  })
  return stack.length ? text : output.trim()
}
