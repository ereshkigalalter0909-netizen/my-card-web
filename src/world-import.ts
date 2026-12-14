import { maxBytes, validate } from '../server/world-entries.ts'
import { importLorebook } from './sillytavern/importer'
import type { Row } from './WorldTools'

function keywords(value?: string | string[]) {
  return typeof value === 'string' ? value.split(/[,，]/).map(k=>k.trim()).filter(Boolean) : value ?? []
}

export function readReplacement(text: string, current: Row[]) {
  let data: unknown
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')) }
  catch { throw Error('JSON 格式错误，请选择完整的世界书文件。') }
  const book = importLorebook(Array.isArray(data) ? {entries:data} : data)
  const entries = book.entries.map((entry,i) => {
    const id = entry.uid ?? book.entryKeys?.[i]
    const uid = typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id
    const logic = entry.selectiveLogic
    return {
      ...entry, uid, comment: entry.comment ?? '', key:keywords(entry.key), keysecondary:keywords(entry.keysecondary),
      selectiveLogic:typeof logic === 'string' ? ['and_any','not_all','not_any','and_all'].indexOf(logic) : logic,
    }
  })
  // The server checks actual portrait ownership/existence on save.
  validate(entries, hash => /^[a-f0-9]{64}$/.test(hash))
  if (new Blob([JSON.stringify(entries)]).size + 1024 > maxBytes) throw Error('世界书超过 12 MB，无法保存。')
  const next = entries as Row[]
  const old = new Map(current.map(e=>[e.uid,e]))
  const ids = new Set(next.map(e=>e.uid))
  const fields = (row: Row) => JSON.stringify(Object.keys(row).sort().map(k=>[k,row[k]]).filter(([,v])=>v!==undefined))
  const added = next.filter(e=>!old.has(e.uid))
  const removed = current.filter(e=>!ids.has(e.uid))
  const changed = next.filter(e=>{
    const prior = old.get(e.uid)
    return prior && fields(prior) !== fields(e)
  })
  return {next,added,removed,changed}
}
