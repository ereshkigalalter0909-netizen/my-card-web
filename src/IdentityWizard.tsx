import './identity.css'
import { StoryOutline } from './StoryOutline'
import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { friends, genders, races, routes, ties, validIdentity, type Identity } from './identity'

const steps = ['行旅名号', '性别', '样貌穿着', '年龄', '种族', '故事背景', '自选关系']
const demon = '域外天魔'

export function IdentityWizard({name, initial, onBack, onDone}: {
  name: string
  initial?: Identity
  onBack: () => void
  onDone: (identity: Identity) => void
}) {
  const [step, go] = useState(initial ? initial.route === routes[1] ? 6 : 5 : 0)
  const [route, setRoute] = useState<Identity['route'] | undefined>(initial?.route)
  const [draft, setDraft] = useState<Omit<Identity,'route'>>(initial ?? {
    name, gender: '', appearance: '', age: 0, race: '', guise: '人族', bonds: [],
  })
  const update = (change: Partial<Omit<Identity,'route'>>) => setDraft({...draft, ...change})
  const {gender, appearance, age, race, guise, bonds} = draft
  function chooseRace(next: string) {
    if (next === race) return
    if (next === demon) {
      setRoute(routes[1])
      update({race: demon})
    } else {
      if (race === demon) setRoute(undefined)
      update({race: next, guise: next, bonds: []})
    }
  }
  const breaker = route === routes[1]
  const last = breaker ? 6 : 5
  const profile = {...draft, route, name: draft.name.trim(), appearance: appearance.trim()}
  const ready = step >= 5 ? validIdentity(profile) :
    [profile.name, gender, profile.appearance, Number.isSafeInteger(age) && age > 0, race][step]
  const showGuise = (step === 4 || step === 5) && race === demon
  const allFriends = friends.every(key => bonds.includes(key))

  function toggle(keys: string[], checked: boolean) {
    update({bonds: Object.keys(ties).filter(k => keys.includes(k) ? checked : bonds.includes(k))})
  }

  return <form key={step} className="entry-form identity" aria-labelledby="identity-step" onSubmit={event => {
    event.preventDefault()
    if (!ready) return
    if (step < last) return go(step + 1)
    if (validIdentity(profile)) onDone(profile)
  }}>
    <div className="identity-title">
      <h2 id="identity-step" aria-live="polite">{steps[step]}</h2>
      <span>第{'一二三四五六七'[step]}步 · {step === 6 ? '可多选或跳过' : '重新入世'}</span>
    </div>
    {step === 0 && <input required autoFocus id="input-entry-name" aria-label="行旅名号" maxLength={24} autoComplete="nickname"
      placeholder="输入姓名" value={draft.name} onChange={e => update({name: e.target.value})} />}
    {step === 1 && <div className="identity-options">
      {genders.map(g => <button key={g} type="button" aria-pressed={gender === g}
        onClick={() => { update({gender: g}); go(2) }}>{g}</button>)}
    </div>}
    {step === 2 && <textarea required autoFocus aria-label="样貌穿着" rows={4} placeholder="墨发高束，身披红色长袍，背负巨剑。"
      value={appearance} onChange={e => update({appearance: e.target.value})} />}
    {step === 3 && <input required autoFocus type="number" min="1" step="1" inputMode="numeric" placeholder="输入年龄（正整数）"
      aria-label="年龄" value={age || ''} onChange={e => update({age: e.target.valueAsNumber})} />}
    {step === 4 && <>
      <div className="identity-options races">
        {Object.keys(races).map(r => <button type="button" key={r} aria-pressed={race === r}
          disabled={r === demon && route === routes[0]} onClick={() => chooseRace(r)}>{r}</button>)}
      </div>
      <p aria-live="polite">{races[race] || '点选族名，查看族源与天赋。'}</p>
      {route === routes[0] && <small>「前世因果」无法选择域外天魔。<button className="identity-clear" type="button"
        onClick={() => setRoute(undefined)}>取消故事背景选择</button></small>}
    </>}
    {step === 5 && <>
      <div className="identity-options routes">
        {routes.map((r,i) => <button type="button" key={r} aria-pressed={route === r}
          disabled={!i && race === demon} onClick={() => {
            if (i) chooseRace(demon)
            setRoute(r)
          }}>
          {r}<small>{i ? '以域外天魔之身入世，可自定旧识。' : race === demon
            ? '域外天魔无法选择前世因果，请返回改选种族。' : '沿前世因果入世，承续旧日命途。'}</small>
        </button>)}
      </div>
      <p>{draft.name} · {gender} · {age} 岁 · {race}</p>
    </>}
    {showGuise && <label className="identity-guise">相貌与能力均与
      <select aria-label="显现族相" value={guise} onChange={e => update({guise: e.target.value})}>
        {Object.keys(races).map(r => <option key={r}>{r}</option>)}
      </select>无异。</label>}
    {step === 6 && <div className="identity-bonds">
      {Object.entries(ties).map(([key,text]) => <div key={key}>
        <label><input type="checkbox" checked={bonds.includes(key)} onChange={e => toggle([key],e.target.checked)} />
          <span>{key}<small>{text}</small></span></label>
        {key === '林微月' && <label><input type="checkbox" checked={allFriends} onChange={e => toggle(friends,e.target.checked)} />
          <span>三位青梅<small>一同选择柳飞絮、林微月、姚江雪。</small></span></label>}
      </div>)}
    </div>}
    {step === 5 && <StoryOutline name={profile.name} />}
    <div className="entry-actions">
      <button className="entry-back" type="button" data-sound="back" onClick={() => step ? go(step - 1) : onBack()}>
        <ArrowLeft size={16}/> 返回</button>
      {step !== 1 && <button id="btn-enter-game" className="entry-submit" disabled={!ready} type="submit">
        {step === 6 && !bonds.length ? '不设关系，选择开局' : step === last ? '选择开局' : steps[step + 1]} <ArrowRight size={17} /></button>}
    </div>
  </form>
}
