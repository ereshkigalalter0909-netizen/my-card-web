// One-time migration only. Store the data outside dist and the Git index.
import { DatabaseSync } from 'node:sqlite'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const source = new DatabaseSync('.world-data/world.sqlite', { readOnly: true })
source.exec('BEGIN')
const sql = [readFileSync('cloudflare/schema.sql', 'utf8')]
function insert(table, ...values) {
  const encoded = values.map(v => typeof v === 'number' ? v : "'" + v.replaceAll("'", "''") + "'")
  sql.push('INSERT INTO ' + table + ' VALUES (' + encoded.join(',') + ');')
}
function parts(table, id, content) {
  let part = 0
  // Leave room for UTF-8 and SQL escaping under D1's statement length limit.
  for (let i=0; i<content.length;) {
    let end = i+20000
    if (/[\uD800-\uDBFF]/.test(content.charAt(end-1))) end--
    insert(table, id, part++, content.slice(i,end))
    i=end
  }
}
const books = source.prepare('SELECT * FROM books ORDER BY version').all()
assert(books.some(b=>b.version>=0) && books.filter(b=>b.version>=0).length<=5)
for (const b of books) {
  assert.equal(JSON.parse(b.content).length,b.count)
  insert('books',b.version,b.revision,b.updated,b.author,b.note,b.count)
  parts('book_parts',b.revision,b.content)
}
const portraits = source.prepare('SELECT * FROM portraits').all()
for (const p of portraits) {
  insert('portraits',p.hash,p.mime,p.published)
  parts('portrait_parts',p.hash,Buffer.from(p.data).toString('base64'))
}
source.close()
const migration=sql.join('\n')
const trial=new DatabaseSync(':memory:')
trial.exec(migration)
for(const b of books) {
  const rebuilt=trial.prepare('SELECT content FROM book_parts WHERE revision=? ORDER BY part').all(b.revision).map(r=>r.content).join('')
  assert(rebuilt===b.content,'Version mismatch '+b.version)
}
for(const p of portraits) {
  const rebuilt=trial.prepare('SELECT content FROM portrait_parts WHERE hash=? ORDER BY part').all(p.hash).map(r=>r.content).join('')
  assert(Buffer.from(rebuilt,'base64').equals(p.data))
}
trial.close()
writeFileSync('.world-data/initial-d1.sql',migration)
console.log('Verified versions:',books.map(b=>b.version),'portraits:',portraits.length,'bytes:',Buffer.byteLength(migration))
