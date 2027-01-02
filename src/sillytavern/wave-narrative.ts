type Row = Record<string, unknown>

// Use the preset's identifiers and order flags as the only persisted state.
const choices = [
  ['局势', 'fortune', 'hostile', 'neutral', 'favored'],
  ['推进速度', 'pace', 'slow', 'normal', 'fast'],
  ['结尾问话', 'ending', 'unasked', 'earned-question'],
  ['叙事视角', 'person', 'first', 'second', 'third', 'character-third', 'interaction-first', 'omniscient'],
  ['人物心声', 'mind', 'blackbox', 'folded', 'inline'],
  ['对话比重', 'dialogue', 'more', 'medium', 'less', 'only'],
  ['代写玩家言行', 'speech', 'off', 'on'],
  ['承接玩家输入', 'restate', 'on', 'expand', 'off'],
  ['正文篇幅', 'length', '800-1000', 'dynamic-more', 'dynamic-less'],
].map(([label, key, ...suffixes]) => ({ label, key, ids: suffixes.map(s => 'wave-' + key + '-' + s) }))

const labels: Record<string, string> = {
  'wave-fortune-hostile': '革命公敌 · 阻力更多',
  'wave-fortune-neutral': '街巷见证 · 自然发展',
  'wave-fortune-favored': '护送火种 · 助力更多',
  'wave-pace-slow': '随步而行 · 细写当下',
  'wave-pace-normal': '顺势而进 · 自然推进',
  'wave-pace-fast': '疾步向前 · 加快推进',
  'wave-mind-blackbox': '黑箱 · 只写外在表现',
  'wave-mind-folded': '内心话 · 单独折叠',
  'wave-mind-inline': '内心话 · 融入正文',
  'wave-speech-off': '不抢话 · 自己决定',
  'wave-speech-on': '抢话 · 允许 AI 补写',
}

const storySwitches = [
  ['wave-plot-revolution', '彻底革命', '允许有伏笔的意外转折，可与任一局势叠加。'],
  ['wave-paragraph-length', '段落呼吸', '控制每段长度，整篇字数仍按正文篇幅决定。'],
]
const proseSwitches = [
  ['wave-core-character-motivation', '人物动机', '让人物依自己的目标和处境行动。'],
  ['wave-core-independent-regard', '防神化', '减少旁人对主角无缘由的崇拜。'],
  ['wave-core-knowledge-boundaries', '防全知', '人物只能根据自己掌握的线索判断。'],
  ['wave-character-anti-default', '防刻板', '减少由身份直接推断性格的写法。'],
  ['wave-character-situated', '随境而应', '让人物随情境变化做出具体反应。'],
  ['wave-prose-word-ban', '剪除陈套', '少用套话和惯用句式。'],
  ['wave-prose-lived-language', '抗机械化', '让遣词和对话更贴近生活。'],
  ['wave-prose-vary-portrait', '描写不贴标签', '用动作与细节表现人物特点。'],
  ['wave-prose-metaphor', '比喻强化', '让比喻贴合眼前的场景。'],
]

export function waveNarrative(order: Row[], prompts: Map<unknown, Row>) {
  const flags = new Map<string, boolean>()
  for (const row of order) {
    const id = String(row.identifier)
    const prompt = prompts.get(id)
    if (id.startsWith('wave-') && prompt) flags.set(id, (row.enabled ?? prompt.enabled) !== false)
  }
  // Derive the effective order without overwriting preferences when switching styles.
  const stream = !!flags.get('wave-style-stream-of-consciousness')
  const blocked = new Set<string>()
  const groups = choices.flatMap(({ key, label, ids }) => {
    const available = ids.filter(id => flags.has(id))
    if (!available.length) return []
    const locked = stream && (key === 'person' || key === 'mind')
    if (locked) available.forEach(id => blocked.add(id))
    if (stream && key === 'dialogue') blocked.add('wave-dialogue-only')
    const selected = locked ? ids[0] : available.find(id => flags.get(id) && !blocked.has(id))
    const fallback = stream && key === 'dialogue' && flags.has('wave-dialogue-medium') ? 'wave-dialogue-medium' : ''
    const value = selected ?? fallback
    const options = available.map(id => {
      flags.set(id, id === value)
      const prompt = prompts.get(id)!
      const target = id === 'wave-length-800-1000' && String(prompt.content).match(/本轮正文目标：([^。}]+)/)?.[1]
      return { id, name: target || labels[id] || String(prompt.name || id).trim() }
    })
    return [{ label, key, value, locked, options }]
  })
  const present = ([id]: string[]) => flags.has(id)
  return { flags, groups, blocked, stream, switches: storySwitches.filter(present), prose: proseSwitches.filter(present) }
}

export function chooseWaveOption(order: Row[], id: string, enabled: boolean) {
  const group = choices.find(g => g.ids.includes(id))
  for (const row of order) {
    const key = String(row.identifier)
    if (group?.ids.includes(key)) row.enabled = key === id
    else if (key === id) row.enabled = enabled
    else if (id === 'wave-timebar' && !enabled && ['wave-extra-weather', 'wave-extra-physiology'].includes(key)) row.enabled = false
    else if (key === 'wave-timebar' && enabled && ['wave-extra-weather', 'wave-extra-physiology'].includes(id)) row.enabled = true
  }
}
