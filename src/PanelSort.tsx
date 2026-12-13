import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react'
import { fields, type Field, type Sort } from './ledgerSort'

type Props = {
  panel: string
  value?: Sort
  onChange: (sort: Sort) => void
}

export function PanelSort({ panel, value, onChange }: Props) {
  const hasGrade = ['daofa', 'xumi', 'gu', 'lingshou'].includes(panel)
  const current = value?.field ?? 'original'
  const Direction = value?.descending ? ArrowDown : ArrowUp
  return <div className="ledger-sort" role="group" aria-label="列表排序">
    <ArrowUpDown size={14} aria-hidden="true" />
    {(Object.keys(fields) as Field[]).map(field => {
      if (field === 'grade' && !hasGrade) return null
      const selected = current === field
      const descending = selected ? !value?.descending : field === 'grade'
      const direction = selected && field !== 'original' ? (value?.descending ? '降序' : '升序') : ''
      return <button key={field} id={`btn-sort-${panel}-${field}`} type="button"
        aria-pressed={selected} aria-label={fields[field] + (direction ? '，当前' + direction : '')}
        title={field === 'original' ? '恢复默认顺序' : '按' + fields[field] + (descending ? '降序' : '升序')}
        onClick={() => onChange({ field, descending: field !== 'original' && descending })}>
        {fields[field]}{direction && <Direction size={13} aria-hidden="true" />}
      </button>
    })}
  </div>
}
