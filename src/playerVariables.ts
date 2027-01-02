export const playerVariableGuide = [
  '用户面板.生命是当前生命值，灵力是当前法力。均为非负整数，分别以生命上限、灵力上限为限（缺少上限时为100）。受伤、施法、治疗和恢复后只写变化后的值，减伤与节省由网页结算。',
  '用户面板.当前状态为字符串数组，受伤、恶化、痊愈时更新并保留仍有效的其他状态。',
  '用户面板.修炼天资、天赋神通（开局所选的名称数组，区别于后天神通）、先天属性（魅力、力量、智力、体质、法力、感知、气运）和两项上限由网页维护，只读。体质、法力表示上限。仅特殊事件可改 MudShooter的小卖部.气运值（0~100）。',
].join('\n')

export function playerUpdateRules(content: string) {
  return content.replace(/(    (生命|灵力):\s+type: number\s+range: 0~)100\b/g,
    '$1$2上限（未设时为100）')
}

// Keep the card's field names canonical even if the model echoes UI labels.
export function normalizePlayerPatch(patch: Record<string, unknown>) {
  const result = { ...patch }
  for (const field of ['先天属性', '修炼天资', '天赋神通', '生命上限', '灵力上限', '法力上限']) delete result[field]
  const aliases = {
    生命: ['当前生命值', '当前生命', '生命值'],
    灵力: ['当前法力值', '当前法力', '法力值', '法力', '当前灵力'],
    当前状态: ['伤势状态'],
  }
  for (const [key, alternatives] of Object.entries(aliases)) {
    for (const name of alternatives) {
      if (!Object.hasOwn(result, key) && Object.hasOwn(result, name)) result[key] = result[name]
      delete result[name]
    }
  }
  if (typeof result.当前状态 === 'string') {
    result.当前状态 = result.当前状态 && result.当前状态 !== '无' ? [result.当前状态] : []
  }
  return result
}
