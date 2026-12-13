import { catalogGrade } from './itemDetails'

export const fields = { original: '默认', kind: '种类', grade: '品阶', name: '名称' }
export type Field = keyof typeof fields
type Row = readonly string[]
export type Sort = { field: Field; descending: boolean }
const pinyin = new Intl.Collator('zh-CN-u-co-pinyin', { numeric: true })

function gradeValue(row: Row) {
  const grade = catalogGrade(row[1], row[3], row[0] === '红尘杂物')
  if (!grade) return undefined
  if (grade === '凡品') return 0
  const level = grade.match(/^([一二三四五六七八九十]|\d+)[品阶]/)?.[1]
  if (level) return Number(level) || '零一二三四五六七八九十'.indexOf(level)
  const tier = grade.match(/^([黄玄地天])阶/)?.[1]
  const quality = grade.match(/([下中上极])品/)?.[1]
  if (tier || quality) {
    const base = tier ? '黄玄地天'.indexOf(tier) * 4 : 0
    return base + (quality ? '下中上极'.indexOf(quality) + 1 : 1)
  }
}

function kind(row: Row) {
  // The first field of a Gu entry is its current status.
  return row[3].match(/品(.+蛊)$/)?.[1] ?? row[0].split(' · ')[0]
}

export function sortedRows(rows: readonly Row[], sort?: Sort) {
  if (!sort || sort.field === 'original') return rows
  const direction = sort.descending ? -1 : 1
  return [...rows].sort((a, b) => {
    if (sort.field === 'grade') {
      const x = gradeValue(a)
      const y = gradeValue(b)
      // Keep entries without a grade at the end in both directions.
      if (x === undefined || y === undefined) return Number(x === undefined) - Number(y === undefined)
      return (x - y) * direction
    }
    if (sort.field === 'kind') return pinyin.compare(kind(a), kind(b)) * direction
    return pinyin.compare(a[1], b[1]) * direction
  })
}
