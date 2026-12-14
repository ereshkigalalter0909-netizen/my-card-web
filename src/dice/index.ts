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
  const fields: Record<string, string> = {
    curAction: roll.actionSummary.replace(/[{}<>]/g, ''), curRoll: String(roll.rollResult ?? '免检'),
    curBand: roll.rollBand, curPlayerTier: tier, curMode: roll.protocolMode, curIntent: roll.intentType,
    curNpcRoll: String(npc?.npcRoll ?? ''), curNpcTier: npc?.npcTier ?? '', curNpcOut: npc?.npcOutcome ?? '免投',
    curClash: npc?.clashSummary ?? '', curDiffLabel: difficulty, curDiff: mode,
    userRealm: String((data.用户面板 as Record<string, unknown>)?.修为境界 ?? '凡人'),
  }
  return { prompt, label, fields, value: roll.rollResult ?? 0 }
}

// Only interpolate known data. Never execute code from a published Tavern template.
export function renderRule(text: string, fields: Record<string, string>) {
  const evil = fields.curDiff === 'evil'
  return text.replace(/<%_?\s*if\s*\((_isEvil37|curClash)\)\s*\{\s*_?%>([\s\S]*?)<%_?\s*\}\s*_?%>/g,
    (_, key, body: string) => {
      const [yes, no = ''] = body.split(/<%_?\s*\}\s*else\s*\{\s*_?%>/)
      return (key === '_isEvil37' ? evil : fields.curClash) ? yes : no
    }).replace(/<%([\s\S]*?)%>/g, (_, code: string) => {
      const expr = code.trim().replace(/^[-=]\s*/, '').trim()
      if (Object.hasOwn(fields, expr)) return fields[expr]
      if (expr.startsWith('curPlayerTier ?')) return fields.curPlayerTier + ' · '
      if (expr.startsWith('curNpcRoll !==') && fields.curNpcRoll)
        return fields.curNpcRoll + '点 · ' + (expr.includes('curNpcTier') ? fields.curNpcTier + ' · ' : '')
      const version = expr.match(/^_isEvil37\s*\?\s*'(v[\d.]+)'\s*:\s*'(v[\d.]+)'$/)
      return version ? version[evil ? 1 : 2] : ''
    }).trim()
}
