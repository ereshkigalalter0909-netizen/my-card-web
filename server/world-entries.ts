export const maxBytes = 12 * 1024 * 1024
type Entry = { uid: number; folder?: string; portrait?: string; character?: string; disable?: boolean }
export class Invalid extends Error {}

export function validate(entries: unknown, hasImage: (hash: string) => boolean): asserts entries is Entry[] {
  if (!Array.isArray(entries) || !entries.length || entries.length > 5000) throw new Invalid('世界书应包含 1 至 5000 条记录。')
  const ids = new Set<number>()
  const characters = new Set<string>()
  for (const e of entries) {
    if (!e || !Number.isSafeInteger(e.uid) || e.uid < 0 || ids.has(e.uid)) throw new Invalid('条目编号无效或重复。')
    ids.add(e.uid)
    const keys = (arr: unknown) => Array.isArray(arr) && arr.every(v => typeof v === 'string' && v.length <= 1024)
    if (typeof e.content !== 'string' || typeof e.comment !== 'string' || !keys(e.key) || !keys(e.keysecondary) ||
        ['constant','disable','selective','useProbability','caseSensitive','matchWholeWords','excludeRecursion','preventRecursion','excluded']
          .some(k => e[k] != null && typeof e[k] !== 'boolean') ||
        ['probability','order','position','depth','scanDepth','delayUntilRecursion'].some(k =>
          e[k] != null && !(k === 'delayUntilRecursion' && typeof e[k] === 'boolean') && (!Number.isSafeInteger(e[k]) || e[k] < 0)) ||
        e.probability > 100 || e.position > 7 || ![0,1,2,3].includes(e.selectiveLogic ?? 0) ||
        ['folder','character','portrait'].some(k => e[k] != null && (typeof e[k] !== 'string' || e[k].length > 128))) {
      throw new Invalid('请检查条目 #' + e.uid + ' 的内容、关键词和触发参数。')
    }
    if (e.portrait) {
      const name = e.character?.trim()
      if (!name || characters.has(name)) throw new Invalid('请为每张立绘填写唯一的角色姓名。')
      if (!hasImage(e.portrait)) throw new Invalid('条目 #' + e.uid + ' 的立绘已失效，请重新上传。')
      characters.add(name)
    }
  }
}
