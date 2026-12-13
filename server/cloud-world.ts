import { BlobPreconditionFailedError, get, head, put } from '@vercel/blob'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { gunzip, gzip } from 'node:zlib'
import { worldApi } from './world.ts'

const unpack = promisify(gunzip)
const pack = promisify(gzip)
const file = 'world/world.sqlite.gz'
type Snapshot = { etag: string; bytes: Buffer }

export function cloudWorld(storage = { get, head, put }): ReturnType<typeof worldApi> {
  let cache: Snapshot | undefined
  return async (req, res, url, author) => {
    const previous = cache
    const result = await storage.get(file, { access: 'private', useCache: false, ifNoneMatch: previous?.etag })
    const snapshot = !result ? undefined : result.statusCode === 304 ? previous : {
      etag: result.blob.etag,
      bytes: await unpack(new Uint8Array(await new Response(result.stream).arrayBuffer())),
    }
    cache = snapshot
    // Each invocation owns its working copy. Never acknowledge a save before
    // the private, conditional write succeeds, even on a warm function instance.
    const dir = await mkdtemp(join(tmpdir(), 'zhutian-'))
    const path = join(dir, 'world.sqlite')
    try {
      if (snapshot) await writeFile(path, snapshot.bytes)
      const handle = worldApi(path, async () => {
        const bytes = await readFile(path)
        try {
          // Private GET may return a weak HTTP validator. Only use Blob's
          // strong tag for the same snapshot, never a newer object's tag.
          let ifMatch = snapshot?.etag
          if (snapshot && !ifMatch) throw new Error('Missing Blob ETag')
          if (ifMatch?.startsWith('W/')) {
            const { etag } = await storage.head(file)
            if (!etag || etag.startsWith('W/') || 'W/' + etag !== ifMatch) return false
            ifMatch = etag
          }
          const saved = await storage.put(file, await pack(bytes), {
            access: 'private', addRandomSuffix: false, contentType: 'application/octet-stream',
            allowOverwrite: !!snapshot, ifMatch,
          })
          cache = { bytes, etag: saved.etag }
          return true
        } catch (error) {
          if (error instanceof BlobPreconditionFailedError) return false
          throw error
        }
      })
      await handle(req, res, url, author)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  }
}
