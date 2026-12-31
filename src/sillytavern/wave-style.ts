import { isRecord } from '../session'
import type { ChatPreset } from './importer'
import { resolveOrder } from './prompt-assembler'

type Settings = ChatPreset['settings']
export const customStyleId = 'wave-style-custom'
const assignment = /\{\{setvar::wave_cfg_style::([\s\S]*?)\}\}/

function prompts(settings: Settings) {
  return Array.isArray(settings.prompts) ? settings.prompts.filter(isRecord) : []
}

// Use the same order and enable flags as the assembler, including imported presets.
export function waveStyles(settings: Settings, order = resolveOrder(settings)) {
  const definitions = new Map(prompts(settings).map(p => [p.identifier, p]))
  return order.flatMap(row => {
    const id = row.identifier
    const prompt = definitions.get(id)
    if (typeof id !== 'string' || !id.startsWith('wave-style-') || !prompt) return []
    return [{ id, name: String(prompt.name || id), enabled: (row.enabled ?? prompt.enabled) !== false }]
  })
}

export function selectWaveStyle(settings: Settings, id: string) {
  const next = structuredClone(settings)
  const order = resolveOrder(next)
  const ids = new Set(waveStyles(next, order).map(style => style.id))
  if (id && !ids.has(id)) return settings
  for (const row of order) {
    if (typeof row.identifier === 'string' && ids.has(row.identifier)) row.enabled = row.identifier === id
  }
  return next
}

export function customStyleText(settings: Settings) {
  const prompt = prompts(settings).find(p => p.identifier === customStyleId)
  const text = String(prompt?.content ?? '').match(assignment)?.[1]
  return text?.replace(/^<writing_style>\n([\s\S]*)\n<\/writing_style>$/, '$1')
}

// Keep the native setvar so exported presets work without a web-only setting.
export function setCustomStyleText(settings: Settings, text: string): Settings {
  const value = text.replaceAll('{{', '｛｛').replaceAll('}}', '｝｝')
  const content = '{{setvar::wave_cfg_style::<writing_style>\n' + value + '\n</writing_style>}}'
  return { ...settings, prompts: prompts(settings).map(p => p.identifier === customStyleId
    ? { ...p, content: String(p.content).replace(assignment, () => content) } : p) }
}
