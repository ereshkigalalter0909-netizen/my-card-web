import { Buffer } from 'node:buffer'

import { Invalid } from './world-entries.ts'
export { Invalid, maxBytes, validate } from './world-entries.ts'

export function imageMime(bytes: Buffer) {
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR') return 'image/png'
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return 'image/jpeg'
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP') return 'image/webp'
  throw new Invalid('仅支持 PNG、JPG、WebP 立绘。')
}
