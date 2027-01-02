import { fields, count, stageDetails, stages, YEAR, type Fields } from './calendar.ts'
import { speed, powerInfo, physiques, type Build } from './creation.ts'
import { ageOf, perishable } from './formulas.ts'
import { herbsIn } from './alchemy'

const hasKF=(raw:Fields)=>String(fields(raw.MudShooter的小卖部).系统名称).includes('KF系统')
const luck=(raw:Fields,b:Build)=>{
  const n=fields(raw.MudShooter的小卖部).气运值
  return typeof n==='number'&&Number.isFinite(n)?Math.max(0,Math.min(100,Math.round(n))):b.stats.气运
}
export function traits(b:Build,raw:Fields){
  const p=fields(raw.用户面板), s=b.stats, stage=stageDetails(p.修为境界)
  const bonus=(k:string,n:number)=>b.talents.includes(k)?n:0
  const growth=1+Math.max(0,(stage?.index??1)-1)*0.5+(stage?.part??0)/8
  return {魅力:s.魅力,力量:s.力量+bonus('力拔千钧',15),智力:Math.min(100,s.智力+bonus('天资聪慧',10)),
    体质:Math.round((s.体质+bonus('身形矫健',10))*growth),
    法力:hasKF(raw)?0:Math.round(s.法力*growth*(100+bonus('聚灵脉',15)+bonus('百脉通流',25)+bonus('道法通玄',30))/100),
    感知:Math.round((s.感知+bonus('明察秋毫',15))*growth*(1+bonus('天听地视',0.5))),气运:luck(raw,b)}
}
function syncTraits(raw:Fields,b:Build){
  const p=fields(raw.用户面板), t=traits(b,raw)
  Object.assign(p,{先天属性:t,生命上限:t.体质,灵力上限:t.法力,修炼天资:b.grade,天赋神通:[...b.talents]})
  fields(raw.MudShooter的小卖部).气运值=t.气运
  if(b.grade==='十绝体' && b.body){
    p.特殊体质={...fields(p.特殊体质),[b.body]:{介绍:physiques[b.body]}}
    p.灵根=physiques[b.body].split(' · ')[0]
  }
  for(const k of b.talents){
    const info=powerInfo(k)!
    p.神通={...fields(p.神通),[k]:{品阶:info.tier+'阶',介绍:info.text}}
  }
  return t
}
export function seedBuild(raw:Fields,b:Build){
  fields(raw.MudShooter的小卖部).气运值=b.stats.气运
  const p=fields(raw.用户面板), t=syncTraits(raw,b)
  p.生命=t.体质
  p.灵力=t.法力
  if(b.talents.includes('神秘小瓶')){
    p.持有物品={...fields(p.持有物品),神秘小瓶:{类型:'法宝',数量:1,作用:powerInfo('神秘小瓶')!.text+'每过30日凝聚一滴。'}}
    p.灵液滴数=1
  }
}
function practiceDays(input:string,baseDays:number){
  for(const clause of input.split(/[。！？；，,\n]/)){
    if(/(?:不|没|别|停止|结束|打断|询问|听说|如果|假如|如何|关于|教导|打算|准备|能否|是否|想要|让他|让她|[?？])/.test(clause))continue
    const match=clause.match(/^(?:(?:我|自己|开始|继续|专心|原地|就地|返回洞府|在.{1,12}?(?:中|内|里))\s*)*(?:闭关(?!炼丹|炼器)|修炼|修行|吐纳|打坐|冲击瓶颈|尝试突破|运功修炼)/)
    if(!match) continue
    const parts=clause.slice(match[0].length).matchAll(/([\d零一二两三四五六七八九十百千万半]+)(?:个)?(年|月|天|日)/g)
    let days=0
    for(const [,n,u] of parts) days+=(n==='半'?0.5:ageOf(n))*(u==='年'?YEAR:u==='月'?30:1)
    return days?Math.min(10000000*YEAR,Math.ceil(days)):Math.ceil(baseDays/20)
  }
  return 0
}
// Convert days at the current rate into successive stages, keeping fractional progress in the snapshot.
export function trainingPlan(b:Build,raw:Fields,input:string){
  const p=fields(raw.用户面板), stage=stageDetails(p.修为境界)
  if(!stage||hasKF(raw)||!stages[stage.index][2])return
  let {index,part}=stage
  const duration=()=>stages[index][2]*YEAR/4
  const days=practiceDays(input,duration())
  if(!days)return
  const previous=count(p.修炼进度)
  // One unit is 1/10000 of a base training day. Keep old saves' millionths-of-a-point scale.
  const perPoint=()=>duration()*100
  const fraction=Number(p.进度余量)/1e6
  const remainder=fraction>0 && fraction<1 ? Math.round(fraction*perPoint()) : 0
  let work=days*Math.round(speed(b)*10000)+previous*perPoint()+remainder
  let steps=0
  while(perPoint()>0 && work>=perPoint()*100){
    work-=perPoint()*100
    steps++
    if(++part===4){part=0;index++}
  }
  const progress=perPoint()?Math.floor(work/perPoint()):0
  const carry=perPoint()?(work%perPoint())*1e6/perPoint():0
  const realm=steps?stages[index][0]+(duration()?'境'+['初期','中期','后期','圆满'][part]:''):p.修为境界
  return {days,realm,progress,carry,gain:steps*100+progress-previous}
}
function growthPlan(raw:Fields,input:string){
  const name=input.trim().match(/^催熟\s*[：:]?\s*(.+?)[。！!]?$/)?.[1]
  if(!name)return
  const h=herbsIn(raw).filter(h=>(h.name===name||h.key===name)&&perishable(h.name)).sort((a,b)=>a.age-b.age)[0]
  if(!h || !count(fields(raw.用户面板).灵液滴数))return {message:'未找到可催熟灵植或灵液不足，不消耗。'}
  const dest=h.name+'（'+(h.age+1000)+'年）'
  return {h,dest,message:'消耗一滴，取一株'+h.key+'催熟为'+dest+'。'}
}
export function creationGuide(b:Build|undefined,raw:Fields|undefined,input:string){
  if(!b||!raw)return ''
  const plan=trainingPlan(b,raw,input), t=traits(b,raw)
  const notes=[
    '【主控命格】'+JSON.stringify(t)+'。魅力决定相貌评价和言辞可信度，力量影响角力，智力固定影响辨伪，体质和法力为生命与灵力上限，感知影响洞察。气运越高越易逢凶化吉，越低越多险阻，仅特殊事件可修改MudShooter的小卖部.气运值（0至100）。',
    b.grade+'等天资，按实际天资评价主角，不附加任何默认修炼加成。修炼速度×'+speed(b).toFixed(1)+'。'+(b.grade==='十绝体'&&b.body?b.body+' · '+physiques[b.body]:''),
    ...b.talents.map(k=>k+' · '+powerInfo(k)!.text),
    plan?'本轮实际修炼'+plan.days+'天，进度增加'+plan.gain+'个百分点，结算后为'+plan.realm+' '+plan.progress+'%。按此描写，网页已算时间和进度。':'本轮常规修炼增量为0，特殊机缘、恢复修为等按剧情另记。',
    '生命、灵力按减伤和节省前的实际数值更新，网页自动扣减消耗并处理属性加成，不重复加算。'
  ]
  if(b.talents.includes('神秘小瓶'))notes.push('灵液余'+count(fields(raw.用户面板).灵液滴数)+'滴，每30天一滴。'+(growthPlan(raw,input)?.message??'')+'由网页结算，勿改库存。')
  return notes.join('\n')
}
export function applyTraining(prev:Fields,raw:Fields,b:Build,input:string,story:string){
  const p=fields(raw.用户面板), old=fields(prev.用户面板)
  const plan=trainingPlan(b,prev,input)
  const planned=plan&&!hasKF(raw)&&!/恢复.{0,6}修为|修为.{0,3}恢复|解开.{0,6}封印|重回巅峰/.test(story)
  if(planned){
    Object.assign(p,{修为境界:plan.realm,修炼进度:plan.progress,进度余量:plan.carry})
    const report=fields(raw.天道结算)
    raw.天道结算={...report,经过天数:Math.max(plan.days,count(report.经过天数))}
  }else if(old.修为境界!==p.修为境界)p.进度余量=0
  const t=syncTraits(raw,b)
  const cost=(key:string,discount:number)=>Math.round(Math.max(0,count(old[key])-count(p[key]))*discount)
  const has=(name:string)=>b.talents.includes(name)
  p.生命=Math.min(t.体质,count(p.生命)+cost('生命',(has('铜皮铁骨')?0.35:0)+(has('护心劲')?0.1:0)))
  if(!p.生命 && !/敌人|袭击|斩杀|偷袭|围杀|击杀/.test(story) &&
      ((has('强运')&&/意外|坠崖|塌方|失足|跌落/.test(story))||(has('鸿运齐天')&&/天灾|地震|洪水|雷暴|风雪|山崩|塌方|坠崖|失足|跌落|意外/.test(story))))p.生命=1
  p.灵力=Math.min(t.法力,count(p.灵力)+cost('灵力',has('道法通玄')?0.4:0))
  return planned
}
export function settleBottle(prev:Fields,raw:Fields,input:string,days:number){
  const p=fields(raw.用户面板), old=fields(prev.用户面板)
  const elapsed=count(old.凝液天数)+days
  p.凝液天数=elapsed%30
  p.灵液滴数=count(old.灵液滴数)+Math.floor(elapsed/30)
  const bag=fields(p.持有物品)
  bag.神秘小瓶=structuredClone(fields(old.持有物品).神秘小瓶)
  const growth=growthPlan(prev,input)
  if(!growth?.h)return
  const {h,dest}=growth
  const stock=fields(old.持有物品)
  const item=fields(stock[h.key])
  if(h.count>1)bag[h.key]={...item,数量:h.count-1}
  else delete bag[h.key]
  bag[dest]={...item,年份:h.age+1000,数量:count(fields(stock[dest]).数量)+1}
  p.灵液滴数=count(p.灵液滴数)-1
}
