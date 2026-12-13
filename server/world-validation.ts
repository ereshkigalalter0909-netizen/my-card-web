import { Buffer } from 'node:buffer'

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

export function imageMime(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR') return 'image/png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  throw new Invalid('仅支持 PNG、JPG、WebP 立绘。')
}
