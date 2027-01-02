import { battleHint, military, victories } from './battleState.ts'
import { advanceClock, count, dateOf, demonLore, fields, vitality, YEAR, type Fields } from './calendar.ts'
import { actions, advanceEvents, beastRisk, closed, effects, events, create, finish, initChronicle, occupied, placeStatus, type Campaign, type Chronicle } from './worldEvents.ts'

const currency={类型:'钱币',品阶:'通用',作用:'可在城镇商铺和拍卖行交易。'}
const inventory=(raw:Fields)=>fields(fields(raw.用户面板).持有物品)
export function stones(raw:Fields){
  const item=inventory(raw).灵石
  return count(Number(fields(item).数量??item))
}
export function seedBag(raw:Fields){
  const p=fields(raw.用户面板), bag=inventory(raw)
  if(Array.isArray(p.持有物品))return
  bag.灵石={...currency,...fields(bag.灵石),数量:stones(raw)}
  p.持有物品=bag
}
const locationOf=(world:Fields)=>[world.当前大域,world.当前区域,world.当前场景].join(' ')
const isSpirit=(world:Fields)=>/灵界/.test(String(world.当前界域))
const healing=/愈血丹|化骨丹|续脉丹|小还元丹|疗伤|治伤|止血|回春/
function rate(c:Chronicle,world:Fields,name:string){
  const war=Object.keys(c.ruins).some(city=>locationOf(world).includes(city))
  const tide=c.current?.kind==='tide'&&isSpirit(world)&&healing.test(name)
  return (war?1.5:1)*(tide?3:1)
}
function addItem(bag:Fields,name:string,qty:number,info:Fields){
  const old=fields(bag[name])
  const total=count(Number(old.数量))+qty
  if(!Number.isSafeInteger(total))return false
  bag[name]={类型:'杂物',品阶:'未鉴定',作用:'待鉴定',...info,...old,数量:total}
  return true
}
const pending=/未能|尚未|并未|没能|未曾|不能|未遂|未果|险些|没有|无法|准备|打算|计划|试图|若能|倘若|假如|只要|将要|企图|未[买获取斩击购付收]|不曾|传闻/
const affirmed=(text:string,test:(s:string)=>boolean)=>text.split(/[。！？\n]/).some(s=>!pending.test(s)&&test(s))
function trade(c:Chronicle,prev:Fields,raw:Fields,r:Fields,text:string,locked:Fields|undefined,warnings:string[]){
  const before=inventory(prev),bag=inventory(raw)
  const world=fields(raw.世界定位)
  let balance=stones(prev)
  const income=count(r.灵石收入)
  const rows=Array.isArray(r.交易)?r.交易:[]
  const items:Fields={}
  let cost=0, valid=rows.length<=30
  const restore=(name:string)=>{
    if(Object.hasOwn(before,name))bag[name]=structuredClone(before[name])
    else delete bag[name]
  }
  const earned=affirmed(text,s=>s.includes('灵石')&&/获得|得到|入账|收下|收到|收获|赚|取走|取出|缴获|拾|捡|赏|赠|交给|递给|给了|入袋|卖出|售出|换得|收入|分得/.test(s))
  const buying=/买下|买到|买入|购入|购得|购买|成交|竞得|拍下|购下|付清|付出|支付|花费|花了|付了|拍得|换取/
  const unconfirmed=/未成交|不买|拒绝|不打算|报价|出价|标价|尚在竞拍/
  const purchase=affirmed(text,s=>buying.test(s)&&!unconfirmed.test(s))
  // A direct inventory patch must not grant unpaid merchandise if the receipt is missing.
  for(const name of Object.keys(bag)){
    if(name==='灵石'||locked?.[name]||rows.some(row=>fields(row).物品===name))continue
    if(count(fields(bag[name]).数量)<=count(fields(before[name]).数量))continue
    if(text.split(/[。！？\n]/).some(s=>s.includes(name)&&(buying.test(s)||unconfirmed.test(s)))){
      restore(name)
      warnings.push(name+' 缺少交易明细，未计入储物栏。')
    }
  }
  if(income&&earned&&Number.isSafeInteger(balance+income)){
    balance+=income
    c.receipts.push('灵石收入 +'+income)
  }
  for(const row of rows){
    const item=fields(row),name=String(item.物品??'').trim(),qty=count(item.数量),base=count(item.总价)
    if(!name || name.length>60 || name in Object.prototype || name==='灵石'||(locked&&Object.hasOwn(locked,name))){valid=false;continue}
    if(!Object.hasOwn(items,name)){
      restore(name)
      items[name]=bag[name]
    }
    const type=String(item.类型??(name.endsWith('丹')?'丹药':'杂物'))
    cost+=Math.ceil(base*rate(c,world,name+type))
    if(!affirmed(text,s=>s.includes(name)&&!unconfirmed.test(s))||!qty||!base||!addItem(items,name,qty,{类型:type,品阶:String(item.品阶??'凡品'),作用:String(item.作用??'购入物品')}))valid=false
  }
  if(rows.length){
    if(valid&&purchase&&Number.isSafeInteger(cost)&&cost<=balance&&/灵石/.test(text)&&!/未成交|交易失败|竞拍失败|余额不足|灵石不足/.test(text)){
      Object.assign(bag,items)
      balance-=cost
      c.receipts.push(rows.map(row=>String(fields(row).物品)+' ×'+String(fields(row).数量)).join('、')+'，支出 '+cost+' 灵石')
    }else warnings.push('交易未入账，请核对正文、灵石余额和交易明细。')
  }else if(!income&&earned&&!purchase){
    // Existing cards may still send the final absolute balance for ordinary loot.
    const amount=fields(bag.灵石).数量
    if(typeof amount==='number'&&count(amount)===amount&&amount>=balance)balance=amount
  }
  bag.灵石={...currency,数量:balance}
  const elixir='归年延寿丹'
  if(/(?:服下|吞下|服用|吞服|吃下).{0,8}归年延寿丹|归年延寿丹.{0,8}(?:入腹|入喉)/.test(text)&&!/(?:未|不曾|尚未|准备|打算|没有|想要|正在考虑)(?:服|吞|吃)/.test(text)&&!locked?.[elixir]){
    const owned=count(fields(before[elixir]).数量)
    if(owned){
      bag[elixir]={...fields(before[elixir]),数量:owned-1}
      c.bonus+=60
      c.receipts.push('服用归年延寿丹，寿限增加六十年')
    }
  }
}
function travel(c:Chronicle,prev:Fields,raw:Fields,text:string,warnings:string[]){
  const old=fields(prev.世界定位),world=fields(raw.世界定位)
  const from=locationOf(old),to=locationOf(world)
  if(from===to)return
  const blockade=closed(c.current).some(city=>to.includes(city)&&!from.includes(city))
  const crossSea=c.current?.kind==='tide'&&isSpirit(old)&&isSpirit(world)&&
    (old.当前大域!==world.当前大域||/航行|乘船|渡海|扬帆|海船/.test(text))
  if((blockade&&!affirmed(text,s=>/突围成功|成功突围|突破.{0,8}(封锁|兽潮|包围)|杀出.{0,6}血路/.test(s)&&!/失败|未成|受阻|被阻/.test(s)))||
     (crossSea&&!affirmed(text,s=>/传送大?阵/.test(s)&&!/未用|未使用|未借助|未通过|不靠|放弃|失效/.test(s)))){
    raw.世界定位=structuredClone(old)
    fields(raw.世界定位).时间=dateOf(c.day).label
    if(prev.当前环境!==undefined)raw.当前环境=structuredClone(prev.当前环境)
    else delete raw.当前环境
    warnings.push('行程受阻。封城须先突围，兽潮期间跨陆须用传送阵。')
    return false
  }
}
function resolve(c:Chronicle,prev:Fields,raw:Fields,report:Fields,text:string,warnings:string[]){
  const e=c.current, target=report.战果
  if(!e)return
  const reject=()=>warnings.push('年表尚未确认该战果，请核对目标、地点和正文结果。')
  const world=fields(raw.世界定位)
  const here=locationOf(world)
  const expected=e.kind==='yin'||e.kind==='snow'||e.kind==='mortal'?/凡界|人界/:e.kind==='crown'?/魔界/:/灵界|魔界/
  const reported=typeof target==='string'&&!!target
  if(!expected.test(String(world.当前界域))){
    if(reported)reject()
    return
  }
  const wins=victories(e,prev,raw,c.day)
  for(const win of wins)record(c,e,win)
  if(!reported||wins.includes(target)||c.current!==e)return
  if(!actions(e,raw,c.day).includes(target)||military(e,target))return reject()
  text=text.split(/[。！？\n]/).filter(s=>!pending.test(s)).join('。')
  if(!text)return reject()
  if(e.prize){
    if(!here.includes(e.place)||!text.includes(e.prize)||!/获得|取得|到手|收入|收下|摘下|寻得|夺得/.test(text))return reject()
    const name=e.prize
    addItem(inventory(raw),name,1,{品阶:'珍稀',类型:/莲|兰|髓/.test(name)?'灵药':/诀|经/.test(name)?'功法':'法器',作用:events[e.kind][0]+'所得'})
  }else if(target.startsWith('收复')){
    const city=target.slice(2)
    if(!text.includes(city)||!/收复|光复|夺回/.test(text))return reject()
    e.freed.push(city)
    c.ruins[city]=c.day+100*YEAR
  }else if(target.endsWith('牵制')){
    const name=target.slice(0,2)
    if(!text.includes(name)&&!(name==='绯晏'&&text.includes('萨洛美')))return reject()
    if(!/出兵|牵制|起兵|发兵|宣战|袭击/.test(text))return reject()
    e.ally=name
    e.alliedAt=c.day
    e.goals=e.goals.filter(n=>n!=='断岳魔将'&&n!=='焚羽魔将')
  }else if(target==='斩魔密谈'){
    if(!/巴尔|烬夜/.test(text)||!/密谈|会面|会晤|面谈/.test(text))return reject()
    e.ally='巴尔'
    e.goals=['陨星圣祖']
  }else if(target==='巴尔登基'||target==='联姻自立'){
    if(!/登基|即位|加冕|登上.{0,5}王座/.test(text))return reject()
    if(target==='联姻自立'&&!/联姻|大婚|结为道侣/.test(text))return reject()
    if(target==='巴尔登基'&&!/巴尔|烬夜/.test(text))return reject()
    c.ruler=target==='巴尔登基'?'巴尔':'主角'
    finish(c,c.day,target+'，魔灵结盟')
  }else if(['yin','tide','storm','snow'].includes(e.kind)){
    const pattern={yin:/破坏.{0,6}血祭|血祭.{0,6}(?:中断|失败|破灭)|破除血祭/,tide:/击退兽潮|兽潮.{0,6}退去|击溃.{0,5}兽群/,storm:/修复定风阵|定风阵.{0,6}修复/,snow:/赈灾|粮草.{0,6}送达/}
    if(!pattern[e.kind as keyof typeof pattern].test(text))return reject()
  }else return reject()
  record(c,e,target)
}

function record(c:Chronicle,e:Campaign,target:string){
  e.done.push(target)
  c.receipts.push('年表 · '+target)
  if(c.current&&e.goals.every(n=>e.done.includes(n))){
    finish(c,c.day,'已平定')
    if(e.kind==='star'&&e.ally==='巴尔'){
      c.ready=c.day
      // The oath is an immediate continuation and takes priority over delayed cycles.
      c.current=create(c,'crown',c.day)
    }
  }
}

export function settle(prev:Fields,raw:Fields,saved:Chronicle|undefined,age:number|undefined,text:string,warnings:string[],locked?:Fields,trainingSpeed=1) {
  const c=saved?structuredClone(saved):initChronicle(prev,age)
  const r=fields(raw.天道结算)
  delete raw.天道结算
  c.receipts=[]
  const old=c.current
  advanceClock(c,raw,r,text,trainingSpeed)
  advanceEvents(c)
  seedBag(raw)
  const success=travel(c,prev,raw,text,warnings)!==false
  if(!success)raw.用户面板={...fields(raw.用户面板),持有物品:structuredClone(inventory(prev))}
  else {
    trade(c,prev,raw,r,text,locked,warnings)
    if(old&&old===c.current){
      if(old.prize && r.战果===old.goals[0]){
        const prize=old.prize
        if(Object.hasOwn(inventory(prev),prize))inventory(raw)[prize]=structuredClone(inventory(prev)[prize])
        else delete inventory(raw)[prize]
      }
      resolve(c,prev,raw,r,text,warnings)
    }
  }
  const p=fields(raw.用户面板), life=vitality(c,p.修为境界)
  p.年龄=life.age
  p.剩余寿元=life.left??life.label
  if(life.left===0)warnings.push('寿元已尽，须处理延寿或寿终剧情。')
  return c
}

export function localSeason(c:Chronicle,world:Fields){
  const date=dateOf(c.day)
  const winter=c.current?.kind==='frost'&&occupied(c.current,c.day).some(n=>locationOf(world).includes(n))
  return winter?{season:'常冬',hint:'亡灵占据，永冻不化'}:date
}
export function guide(c:Chronicle,raw:Fields,input:string){
  const world=fields(raw.世界定位),e=c.current
  const {season,hint}=localSeason(c,world)
  const life=vitality(c,fields(raw.用户面板).修为境界)
  const lines=[
    '【天道年表】'+dateOf(c.day).label+' · '+season+'，'+hint+'。环境轻描，遵循当地气候。主角'+life.age+'岁，'+life.label+'，灵石'+stones(raw)+'。',
    '同日不推进，跨日须填经过天数或世界定位.时间。修炼晋境须经年，按境界年限行文，网页补足差额。仅按正文已完成事实在变量JSON顶层按需增量写“天道结算”，不要复述旧账。示例 {"天道结算":{"经过天数":2,"灵石收入":30,"交易":[{"物品":"愈血丹","类型":"丹药","数量":1,"总价":10}]}}。总价填全部数量的正常原价，正文写实际成交灵石数和物品名，网页自动入袋扣款。勿另改对应库存、年龄、剩余寿元或直接发放年表奖励。城镇商铺、拍卖均可交易，余额不足不能成交。仅报价不结算。',
    ...effects(c),
  ]
  if(e){
    const [name,intro,impact,goal]=events[e.kind]
    lines.push([name,e.place,intro,impact,goal,e.prize?'宝物'+e.prize:'',e.until?'截至'+dateOf(e.until).label:'',placeStatus(c,occupied(e,c.day).concat(closed(e)).join('、'))].filter(Boolean).join(' '))
    const choices=actions(e,raw,c.day)
    const manual=choices.filter(n=>!military(e,n))
    lines.push('当前可处理 '+choices.join('、')+'。仅旁闻不代入现场，不自动加载人物。'+battleHint(e))
    if(manual.length)lines.push('天道结算.战果 仅写一个本轮已完成目标，正文点明目标全名与结果。可选 '+manual.join('、')+'。')
    if(isSpirit(world)&&/海域|外海|海上|深海|海面|溟海/.test(locationOf(world))&&beastRisk(c))lines.push('今日海域有高阶海兽出没，涉海时遭遇，允许避让。')
    if(e.kind==='tide')lines.push('灵界禁止航行，强闯海域极易遭高阶海兽，封城须明确突围成功，疗伤丹按三倍成交。')
    if(e.kind==='star')lines.push('惛飏或绯晏好感100可牵制两将并延缓攻势，巴尔好感100可假借军事支援密谈斩首，随后强制履约。当前盟友'+(e.ally??'无'))
    if(e.kind==='crown')lines.push('巴尔、惛飏、绯晏均好感100时可与其余圣祖联姻自立。')
  }
  if(e?.kind==='star'||e?.kind==='breach'||e?.kind==='crown'||/古魔|魔器|魔气/.test(input))lines.push(demonLore)
  return lines.join('\n')
}
