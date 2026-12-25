
import { fields, type Fields } from './calendar.ts'
import { samePerson, actions, type Campaign } from './worldEvents.ts'

const commanders:Record<string,string>={
  裂隙先锋军:'裂隙先锋统领',蚀魂中军:'蚀魂统领',玄甲后军:'玄甲统领',
}
const yes=(value:unknown)=>value===true||value==='true'
const flag=(raw:Fields,key:string)=>yes(fields(raw.剧情标记)[key])
function down(raw:Fields,person:string,killOnly:boolean){
  for(const [key,value] of Object.entries(fields(raw.剧情标记))){
    if(!yes(value))continue
    if(key.endsWith('_死亡')&&samePerson(key.slice(0,-3),person))return true
    if(!killOnly&&key.endsWith('_战败')&&samePerson(key.slice(0,-3),person))return true
  }
  for(const source of [raw.在场人物,raw.角色面板]){
    for(const [name,value] of Object.entries(fields(source))){
      if(!samePerson(name,person))continue
      const p=fields(value)
      if(yes(p.死亡)||yes(p.已死亡))return true
      // Exact state values only. Memories, rumours and unrelated free text never count.
      const states=[p.当前状态,p.生死状态,p.战斗状态].flat().map(v=>String(v).trim())
      if(states.some(s=>/^(?:已)?(?:死亡|身死|战死|阵亡|陨落|伏诛|被斩杀|魂飞魄散|形神俱灭|身死道消)$/.test(s)))return true
      if(!killOnly&&states.some(s=>/^(?:已)?(?:战败|败亡|被击败|被击溃|败退)$/.test(s)))return true
    }
  }
  return false
}

export function military(e:Campaign,target:string){
  return e.goals.includes(target)&&['star','breach','frost','crown'].includes(e.kind)&&target!=='巴尔登基'
}
export function victories(e:Campaign,prev:Fields,raw:Fields,day:number){
  const results:string[]=[]
  const fallen=(name:string,killOnly:boolean)=>down(raw,name,killOnly)&&!down(prev,name,killOnly)
  const raised=(key:string)=>flag(raw,key)&&!flag(prev,key)
  if(e.kind==='yin'&&fallen('阴罗宗主',true))return ['破除血祭']
  // Freeze the eligible targets for this turn. The final boss unlocks on the next turn.
  for(const target of actions(e,raw,day)){
    if(!military(e,target))continue
    if(target.endsWith('军')){
      const leader=commanders[target]
      if(raised(target+'_溃灭')||(leader&&fallen(leader,false)))results.push(target)
    }else if(target==='玄晦'){
      if(fallen(target,true))e.lichDead=true
      if(raised('玄晦_命匣已毁'))e.phylacteryBroken=true
      if(e.lichDead&&e.phylacteryBroken)results.push(target)
    }else if(fallen(target,e.kind!=='star'||e.ally==='巴尔')){
      results.push(target)
    }
  }
  return results
}

export function battleHint(e:Campaign){
  if(!['yin','breach','frost','star','crown'].includes(e.kind))return ''
  const instructions=['人物战果由变量自动判定，不填战果。确实死亡才写剧情标记中的“角色名_死亡”为true。仅战败写在场人物对应的当前状态为“战败”。重伤、假死和离场不算。']
  if(e.kind==='yin')instructions.push('阴罗宗主死亡也可阻止血祭。')
  if(e.kind==='breach'||e.kind==='crown')instructions.push('军队覆灭时写剧情标记中的“完整军名_溃灭”为true。')
  if(e.kind==='breach')instructions.push('三军统领依次为裂隙先锋统领、蚀魂统领、玄甲统领，修为大乘中期至后期，击败对应统领亦可。')
  if(e.kind==='frost'&&e.goals.includes('玄晦')&&!e.done.includes('玄晦'))instructions.push('命匣摧毁时写剧情标记.玄晦_命匣已毁为true。'+(e.lichDead?'玄晦已死，尚缺命匣。':e.phylacteryBroken?'命匣已毁。':''))
  if(e.kind==='star')instructions.push('魔将被击败后下一轮方可挑战陨星圣祖。普通路线可战败，巴尔路线必须斩杀。')
  return instructions.join('')
}
