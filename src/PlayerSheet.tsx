import { Activity, Flower2, ScrollText, Sparkles } from 'lucide-react'
import { PlayerPortrait } from './PlayerPortrait'
import { powerInfo, speed, statNames } from './creation'
import type { vitality } from './calendar'
import type { ZhutianGameState } from './gameState'
import type { Identity } from './identity'
import './player-sheet.css'

type Player = ZhutianGameState['用户面板']
type SheetProps = {
  opening: number
  player: Player
  identity?: Identity
  attr?: Player['先天属性']
  life?: ReturnType<typeof vitality> | null
}

function Gauge({ name, current, cap }: { name: string; current: number; cap: number }) {
  return <div className="sheet-gauge">
    <div>{name}<strong>{current}<small> / {cap}</small></strong></div>
    <progress aria-label={name} value={current} max={cap || 1} aria-valuetext={current + ' / ' + cap} />
  </div>
}

export function PlayerSheet({ opening, player, identity, attr, life }: SheetProps) {
  const build = identity?.build
  const stats = attr ?? player.先天属性
  const talents = build?.talents ?? player.天赋神通 ?? []
  const age = life?.age ?? identity?.age
  const body = player.特殊体质 && player.特殊体质 !== '无' ? player.特殊体质 : build?.grade === '十绝体' ? build.body : undefined
  const statuses = [...new Set(player.当前状态.filter(s => s && s !== '无'))]
  return <div className="ledger-entries" tabIndex={0} role="region" aria-label="主角详情">
    <article className="player-sheet">
      <PlayerPortrait opening={opening} name={player.姓名} />
      <header className="sheet-name">
        <span className="eyebrow">05 / 07　角色面板</span>
        <h3>{player.姓名}</h3>
        <p>{player.修为境界}{player.所属势力 && player.所属势力 !== '无' && ' · ' + player.所属势力}</p>
        <dl>
          <div><dt>性别</dt><dd>{identity?.gender || '未记录'}</dd></div>
          <div><dt>种族</dt><dd>{identity?.race || '未记录'}</dd></div>
          <div><dt>年岁</dt><dd>{age == null ? '未记录' : age + ' 岁'}</dd></div>
          <div><dt>余寿</dt><dd>{life?.left == null ? life?.label ?? '未记录' : life.left + ' 年'}</dd></div>
        </dl>
      </header>
      <div className="sheet-health">
        <Gauge name="当前生命" current={player.生命} cap={stats?.体质 ?? player.生命上限 ?? 100} />
        <Gauge name="当前法力" current={player.灵力} cap={stats?.法力 ?? player.灵力上限 ?? 100} />
        <Gauge name="修炼进度" current={player.修炼进度} cap={100} />
        <h4><Activity />伤势状态</h4>
        <p>{statuses.join('、') || '暂无伤势记录'}</p>
      </div>
      <div className="sheet-description">
        <h4><ScrollText />初始样貌穿着</h4>
        <p>{identity?.appearance || '未记录'}</p>
        {identity && <small>故事背景 · {identity.route}
          {identity.guise && identity.guise !== identity.race && '　显现族相 · ' + identity.guise}
          {!!identity.bonds.length && '　羁绊 · ' + identity.bonds.join('、')}</small>}
      </div>
      <div className="sheet-traits">
        <h4><Flower2 />修炼天资 <strong>{build?.grade || player.修炼天资 || '未记录'}</strong>
          {build && <small>修炼速度 ×{speed(build).toFixed(1)}</small>}</h4>
        {body && <p>{body}</p>}
        <dl>{statNames.map(k => <div key={k}><dt>{k === '法力' ? '法力上限' : k}</dt>
          <dd>{stats?.[k] ?? (k === '气运' ? player.气运 : '—')}</dd></div>)}</dl>
      </div>
      <div className="sheet-talents">
        <h4><Sparkles />天赋神通</h4>
        {!talents.length && <p>{build ? '未选择天赋神通' : '暂无记录'}</p>}
        {talents.map(name => {
          const info = powerInfo(name)
          return <div key={name}><strong>{name}</strong>{info && <><small>{info.tier}阶</small><p>{info.text}</p></>}</div>
        })}
      </div>
    </article>
  </div>
}
