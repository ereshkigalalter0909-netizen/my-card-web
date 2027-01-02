import { ageOf, formulas, ingredient, type Recipe } from './formulas'
import { craftChance, type Build } from './creation'
export type { Recipe } from './formulas'
import { isRecord } from './session'
import { pillNotes } from './pill'
type Fields = Record<string, unknown>
export type ItemLocks = Record<string, Fields | null>
export type Batch = { recipe: Recipe; before: ItemLocks; after: ItemLocks; message: string; success:boolean }
export const capacity = 9
const validName = (s: unknown): s is string => typeof s === 'string' && !!s.trim() && !['__proto__','constructor','prototype'].includes(s)
const positive = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0

export function validRecipe(value: unknown): value is Recipe {
  if (!isRecord(value) || !isRecord(value.药材) || !isRecord(value.丹药)) return false
  const pill = value.丹药
  if (!validName(pill.名称) || !positive(pill.数量) || typeof pill.品阶 !== 'string' || typeof pill.作用 !== 'string' ||
      Object.hasOwn(value.药材, pill.名称)) return false
  let count = 0
  for (const [name, n] of Object.entries(value.药材)) {
    if (!validName(name) || !positive(n)) return false
    count += n
  }
  return count >= 2 && count <= capacity
}

export const recipes = (formulas as unknown[]).filter(validRecipe)
export function doses(recipe: Recipe) {
  return Object.keys(recipe.药材)
}
export function matchRecipe(selected: string[]) {
  const key = JSON.stringify([...new Set(selected)].sort())
  return recipes.find(recipe => JSON.stringify(doses(recipe).sort()) === key)
}

export function herbKind(name: string, data: Fields) {
  const type = data.类型
  if (type === '灵药' || type === '灵草' || type === '灵药品' || type === '灵药类') return '灵药'
  if (type === '药草' || type === '草药' || type === '药材' || type === '草药类' || type === '草药灵药' || type === '草药灵药品') return '草药'
  if ((!type || type==='灵植' || type==='灵果' || type==='仙草' || type==='仙药') && recipes.some(r=>Object.hasOwn(r.药材,name))) return '灵药'
  if (type === '材料') {
    if (data.分类 === '灵药' || data.子类 === '灵药') return '灵药'
    if (data.分类 === '草药' || data.子类 === '草药' || recipes.some(r => Object.hasOwn(r.药材, name))) return '草药'
  }
}

function inventory(raw?: Fields) {
  const player = raw?.用户面板
  return isRecord(player) && isRecord(player.持有物品) ? player.持有物品 : {}
}
export function herbsIn(raw?: Fields) {
  return Object.entries(inventory(raw)).flatMap(([name, item]) => {
    if (!validName(name) || !isRecord(item)) return []
    const part=ingredient(name)
    const kind = herbKind(part.name, item)
    const age=ageOf(item.年份??item.药龄)||part.years||1
    const count = Number(item.数量 ?? 1)
    return kind && positive(count) ? [{ name:part.name, key:name, age, kind, count, grade: String(item.品阶 ?? '未定'), effect: String(item.作用 ?? item.效用 ?? '') }] : []
  })
}

export function batchSummary(recipe: Recipe) {
  return doses(recipe).join('、') + ' → ' + recipe.丹药.名称 + (recipe.丹药.数量>1 ? ' ×'+recipe.丹药.数量 : '')
}

// Plan against the actual inventory at send time. Never edit the source snapshot.
export function rate(r:Recipe,b?:Build){return craftChance(r.成丹率??95,b)}
export function planBatch(raw: Fields | undefined, recipe: Recipe, build?:Build, roll=0): Batch | null {
  if (!validRecipe(recipe)) return null
  // Pending recipes from older saves may still require several portions of one herb.
  const current=matchRecipe(doses(recipe))
  if(!current||current.丹药.名称!==recipe.丹药.名称)return null
  recipe=current
  const stock=herbsIn(raw).sort((a,b)=>a.age-b.age)
  const bag = inventory(raw)
  const before: ItemLocks = {}, after: ItemLocks = {}
  for (const [name, n] of Object.entries(recipe.药材)) {
    const herb=stock.find(h=>h.name===name && h.age>=(recipe.年份?.[name]??1) && h.count>=n)
    if(!herb)return null
    const {key,count}=herb
    const item=bag[key] as Fields
    before[key]=item
    after[key]=count===n?null:{...item,数量:count-n}
  }
  const { 名称, 数量, 品阶, 作用 } = recipe.丹药
  const old = bag[名称]
  if (old != null && (!isRecord(old) || old.类型 !== '丹药')) return null
  const count = isRecord(old) ? Number(old.数量 ?? 1) : 0
  if (!Number.isSafeInteger(count) || count < 0 || !positive(count + 数量)) return null
  before[名称] = isRecord(old) ? old : null
  after[名称] = { 品阶, ...before[名称], 作用:[作用,...pillNotes(recipe.丹药)].join('\n'), 类型: '丹药', 数量: count + 数量 }
  const success=roll<rate(recipe,build)/100
  if(!success)after[名称]=before[名称]
  const amounts = Object.fromEntries(Object.entries(after).map(([key, item]) => [key, item?.数量 ?? 0]))
  const message = '[本轮物品变量 · 炼丹]\n' + batchSummary(recipe) +
    '\n成丹信息 ' + JSON.stringify(recipe.丹药) +
    '\n本轮炼丹已确定'+(success?'成功':'失败，药材已耗尽本炉份额，未成丹')+'。当前变量为炼制前的库存，结算后「用户面板.持有物品」的数量为 ' + JSON.stringify(amounts) +
    '。数量为零时移除。客户端统一结算这些物品，勿在 <vars> 重复增减，其他变化正常输出。'
  return { recipe, before, after, message, success }
}
