import { Children, type ReactNode } from 'react'
import { Bird, BookOpen, Bug, Gem, ScanLine, Sword, UserRound } from 'lucide-react'
import { CloudThunderFrame } from './ImperialMotifs'
import { detailRecord } from './itemDetails'
import type { ZhutianGameState } from './gameState'
import './item-detail.css'

const archiveIcons = { beast: Bird, insect: Bug, material: Gem, equipment: Sword, person: UserRound, record: BookOpen }

export function ItemDetail({ row, state, children, native }: { row: readonly string[]; state: ZhutianGameState; native?: boolean; children: ReactNode }) {
  const record = detailRecord(state, row, native)
  const Icon = archiveIcons[record.type]
  return <div className="item-detail">
    <figure className="item-detail-art" aria-label={row[1] + '的图鉴图位'}>
      <CloudThunderFrame />
      {record.image ? <img src={record.image.src} alt={record.image.alt} /> : <div className="item-detail-art-empty">
        <Icon size={67} strokeWidth={.75} aria-hidden="true" />
        <span><ScanLine size={13} aria-hidden="true" /> 图鉴图位</span>
      </div>}
    </figure>
    <div className="item-detail-information">
      <dl className="item-detail-facts">
        {record.facts.map(([label, value]) => <div key={label} data-fact={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <div className="item-detail-sections">
        {record.sections.map(section => <section key={section.title}><h3>{section.title}</h3><p>{section.text}</p></section>)}
      </div>
      {Children.toArray(children).length > 0 && <div className="item-detail-actions">{children}</div>}
    </div>
  </div>
}
