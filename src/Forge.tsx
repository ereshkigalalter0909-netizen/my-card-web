import { useState } from 'react'
import { type DifficultyLevel } from './session'
import { budgets, attributes, statNames, aptitude, grades, physiques, powers, tiers, prices, spent, draw, speed, type Build, type Tier } from './creation'
import './forge.css'

type Props = { mode: DifficultyLevel; b: Build; change: (next: Build) => void }

export function Forge({ mode, b, change }: Props) {
  const [tier,setTier]=useState<Tier>('黄')
  const remaining=budgets[mode]-spent(b)
  const free=remaining+(b.useRoll?0:aptitude[b.grade][0])
  const chosen=b.talents
  const toggle=(k:string)=>change({...b,talents:chosen.includes(k)?chosen.filter(n=>n!==k):[...chosen,k]})
  return <>
    <fieldset><legend>先天属性 · 每提高 1 点耗费 1 点</legend>
      {statNames.map(k=>{
        const [min,max,hint]=attributes[k]
        const set=(n:number)=>change({...b,stats:{...b.stats,[k]:Math.max(min,Math.min(max,b.stats[k]+Math.max(0,remaining),Math.round(n)))}})
        return <div className="stat-line" key={k}><b>{k}</b><small>{hint}</small>
          <input type="range" min={min} max={max} aria-label={k} value={b.stats[k]} onChange={e=>set(+e.target.value)}/>
          <input type="number" aria-label={k+'点数'} key={b.stats[k]} min={min} max={max} defaultValue={b.stats[k]} onBlur={e=>{if(+e.target.value!==b.stats[k])set(+e.target.value);e.target.value=String(b.stats[k])}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}}}/>
        </div>
      })}
    </fieldset>
    <fieldset><legend>修炼天资 · 修炼速度 ×{speed(b).toFixed(1)}</legend>
      <div className="identity-options grade-line">{grades.map(k=><button type="button" key={k} aria-pressed={!b.useRoll&&b.grade===k} disabled={free<aptitude[k][0]&&k!=='丁'} onClick={()=>change({...b,grade:k,useRoll:false})}>{k}<small>{aptitude[k][0]} 点</small></button>)}</div>
      <small>每次抽取替换上次结果，退还自选费用，抽取消耗不退。{grades.map(k=>k+aptitude[k][1]+'%').join(' · ')}</small>
      <div className="identity-options"><button type="button" disabled={free<20} onClick={()=>change(draw(b,Math.random()))}>抽取天资 · 20 点</button>
        {b.rolled&&<button type="button" aria-pressed={b.useRoll} onClick={()=>change({...b,useRoll:true,grade:b.rolled!})}>第 {b.draws} 抽 · {b.rolled}{b.useRoll?'（已用）':'（启用）'}</button>}</div>
      {b.grade==='十绝体'&&<><p>任选一体 · 无需额外点数</p><div className="identity-options routes">{Object.entries(physiques).map(([name,text])=><button type="button" key={name} aria-pressed={b.body===name} onClick={()=>change({...b,body:name as Build['body']})}>{name}<small>{text}</small></button>)}</div></>}
    </fieldset>
    <fieldset><legend>天赋神通 · 可不选，最多三项</legend>
      {chosen.map(k=><button type="button" className="identity-clear" key={k} onClick={()=>toggle(k)}>{k} ×</button>)}
      <div className="identity-options genders">{tiers.map(t=><button type="button" key={t} aria-pressed={tier===t} onClick={()=>setTier(t)}>{t}阶 · {prices[t]} 点</button>)}</div>
      <div className="identity-options routes">{Object.entries(powers[tier]).map(([k,text])=><button type="button" key={k} aria-pressed={chosen.includes(k)} disabled={!chosen.includes(k)&&(chosen.length>=3||remaining<prices[tier])} onClick={()=>toggle(k)}>{k}<small>{text}</small></button>)}</div>
    </fieldset>
  </>
}
