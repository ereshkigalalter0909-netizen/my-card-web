import './identity.css'
import { StoryOutline } from './StoryOutline'
import { useState } from 'react'
import { ArrowLeft, ArrowRight } from 'lucide-react'
import { friends, genders, races, routes, ties, validIdentity, type Identity } from './identity'

const demon = '域外天魔'

export function IdentityWizard({name, initial, onBack, onDone}: {
  name: string
  initial?: Identity
  onBack: () => void
  onDone: (identity: Identity) => void
}) {
  const [route, setRoute] = useState<Identity['route'] | undefined>(initial?.route)
  // Keep the ordinary race and the breaker's optional choices independent until submission.
  const [draft, setDraft] = useState<Omit<Identity,'route'>>({
    name, gender: initial?.gender ?? '', appearance: initial?.appearance ?? '', age: initial?.age ?? 0,
    race: initial?.race === demon ? '' : initial?.race ?? '',
    guise: initial?.race === demon ? initial.guise : '', bonds: initial?.bonds ?? [],
  })
  const update = (change: Partial<typeof draft>) => setDraft(prev => ({...prev, ...change}))
  const {gender, appearance, age, bonds} = draft
  const breaker = route === routes[1]
  const race = breaker ? demon : draft.race
  const guise = breaker ? draft.guise || draft.race || '人族' : race
  function chooseRace(next: string) {
    if (next === demon) {
      setRoute(routes[1])
    } else {
      if (breaker) setRoute(routes[0])
      update({race: next})
    }
  }
  const profile = {...draft, route, race, guise, bonds: breaker ? bonds : [],
    name: draft.name.trim(), appearance: appearance.trim()}
  const missing = [
    !profile.name && '姓名', !gender && '性别', !profile.appearance && '样貌穿着',
    !(Number.isSafeInteger(age) && age > 0) && '年龄', !race && '种族', !route && '故事背景',
  ].filter(Boolean)
  const allFriends = friends.every(key => bonds.includes(key))

  function toggle(keys: string[], checked: boolean) {
    update({bonds: Object.keys(ties).filter(k => keys.includes(k) ? checked : bonds.includes(k))})
  }

  return <form className="entry-form role-creator" aria-label="创建角色" onSubmit={event => {
    event.preventDefault()
    if (validIdentity(profile)) onDone(profile)
  }}>
    <div className="creator-scroll">
      <label>行旅名号
        <input required id="input-entry-name" maxLength={24} autoComplete="nickname"
          placeholder="输入姓名" value={draft.name} onChange={e => update({name: e.target.value})} />
      </label>
      <fieldset>
        <legend>性别</legend>
        <div className="identity-options genders">
          {genders.map(g => <button key={g} type="button" aria-pressed={gender === g}
            onClick={() => update({gender:g})}>{g}</button>)}
        </div>
      </fieldset>
      <label>样貌穿着
        <textarea required rows={3} placeholder="示例：墨发高束，身披红色长袍，背负巨剑。"
          value={appearance} onChange={e => update({appearance: e.target.value})} />
      </label>
      <label>年龄
        <input required type="number" min="1" step="1" inputMode="numeric" placeholder="输入年龄（正整数）"
          value={age || ''} onChange={e => update({age: e.target.valueAsNumber})} />
      </label>
      <fieldset>
        <legend>种族</legend>
        <div className="identity-options races">
          {Object.keys(races).map(r => <button type="button" key={r} aria-pressed={race === r}
            onClick={() => chooseRace(r)}>{r}</button>)}
        </div>
        <p aria-live="polite">{races[race] || '点选族名，查看族源与天赋。'}</p>
        {route === routes[0] && <small>选择域外天魔会切换至「破局之人」。</small>}
        {race === demon && <label className="identity-guise">相貌与能力均与
          <select aria-label="显现族相" value={guise} onChange={e => update({guise: e.target.value})}>
            {Object.keys(races).map(r => <option key={r}>{r}</option>)}
          </select>无异。</label>}
      </fieldset>
      <fieldset>
        <legend>故事背景</legend>
        <div className="identity-options routes">
          {routes.map((r,i) => <button type="button" key={r} aria-pressed={route === r}
            onClick={() => setRoute(r)}>
            {r}<small>{i ? '以域外天魔之身入世，可自定旧识。' : breaker
              ? draft.race ? '切换后恢复原种族 · ' + draft.race : '切换后请选择常规种族。'
              : '沿前世因果入世，承续旧日命途。'}</small>
          </button>)}
        </div>
        <StoryOutline name={profile.name || '你'} />
      </fieldset>
      {breaker && <fieldset>
        <legend>自选关系 · 已选 {bonds.length} 人</legend>
        <div className="identity-bonds">
          {Object.entries(ties).map(([key,text]) => <div key={key}>
            <label><input type="checkbox" checked={bonds.includes(key)} onChange={e => toggle([key],e.target.checked)} />
              <span>{key}<small>{text}</small></span></label>
            {key === '林微月' && <label><input type="checkbox" checked={allFriends} onChange={e => toggle(friends,e.target.checked)} />
              <span>三位青梅<small>一同选择柳飞絮、林微月、姚江雪。</small></span></label>}
          </div>)}
        </div>
      </fieldset>}
    </div>
    <div className="creator-footer">
      <p role="status">{missing.length ? '待填写 · ' + missing.join('、') : '已填写完毕 · ' + profile.name}</p>
      <div className="entry-actions">
        <button className="entry-back" type="button" data-sound="back" onClick={onBack}>
          <ArrowLeft size={16}/> 返回</button>
        <button id="btn-enter-game" className="entry-submit" disabled={!validIdentity(profile)} type="submit">
          选择开局 <ArrowRight size={17} /></button>
      </div>
    </div>
  </form>
}
