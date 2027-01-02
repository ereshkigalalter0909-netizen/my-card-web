import mortal from './card/recipes.json' with { type:'json' }
import spirit from './card/spirit-recipes.json' with { type:'json' }
import immortal from './card/immortal-recipes.json' with { type:'json' }
import type { Pill } from './pill.ts'

export type Recipe={药材:Record<string,number>; 丹药:Pill; 分类?:string; 年份?:Record<string,number>; 成丹率?:number}
const years=[0,1,10,30,60,100,300,500,1000,3000,5000,10000,30000,60000,100000]
const tier:Record<string,number>={化神:6,炼虚:7,合体:8,大乘:9,渡劫:10,真仙:11,金仙:12,太乙:13,大罗:14}
const mortalRank:Record<string,number>={回灵丹:1,小还元丹:1,黄元丹:2,聚灵丹:2,筑基丹:3,清虚丹:3,凝元丹:4,昊元丹:4,凝婴丹:5,破障丹:5,绎云丹:5,云雷丹:5,孕神丹:6,愈血丹:1,化骨丹:2,续脉丹:3,净秽丹:4,定颜丹:3,归年延寿丹:5,幻丝迷魂丹:4}
export function ageOf(value:unknown){
  const s=String(value??'').trim().replace(/年份|药龄|年生?/g,'')
  if(/^\d+$/.test(s)) return Number(s)
  const digits='零一二三四五六七八九'
  let total=0,n=0
  for(const c of s.replace('两','二')){
    if(digits.includes(c)) n=digits.indexOf(c)
    else if(c==='万'){total=(total+n||1)*10000;n=0}
    else if('十百千'.includes(c)){total+=(n||1)*10**('十百千'.indexOf(c)+1);n=0}
    else return 0
  }
  return total+n
}
export function ingredient(label:string){
  const age=label.match(/[\d零一二两三四五六七八九十百千万]+年生?/)?.[0]
  return {name:label.replace(/[（(].*?[）)]/g,'').replace(age??'','').trim(),years:ageOf(age)}
}
export const perishable=(name:string)=>!/(粉|晶|髓|砂|露|涎|沙|水|晶核|息壤|紫气|翎灰)$/.test(name)
function ranked(r:Recipe,rank:number,parts=Object.keys(r.药材)):Recipe{
  const 年份=Object.fromEntries(parts.map(label=>{
    const item=ingredient(label)
    return [item.name,item.years||(perishable(item.name)?years[rank]:0)]
  }))
  return {...r,年份,成丹率:101-6*rank}
}
function upper(r:typeof spirit[number]|typeof immortal[number],fallback:number){
  const rank=tier[r.分类.slice(0,2)]??fallback
  return ranked({分类:r.分类,药材:Object.fromEntries(r.丹方.map(m=>[ingredient(m).name,1])),
    丹药:{名称:r.名称,适用境界:r.适用境界,作用:r.功效,数量:1,品阶:r.分类.split('（')[0]}},rank,r.丹方)
}
export const formulas:Recipe[]=[
  ...mortal.map(r=>ranked(r as unknown as Recipe,mortalRank[r.丹药.名称]??1)),
  ...spirit.map(r=>upper(r,7)),...immortal.map(r=>upper(r,12)),
]
export function formulaText(name:string,labels:string[]){
  const r=formulas.find(f=>f.丹药.名称===name)
  const ages=Object.entries(r?.年份??{}).filter(([,n])=>n>0).map(([herb,n])=>herb+n+'年')
  return [labels.join('、'),ages.length?'最低药龄 · '+ages.join('、'):'',r?'基础成丹率 · '+r.成丹率+'%':''].filter(Boolean).join('\n')
}
