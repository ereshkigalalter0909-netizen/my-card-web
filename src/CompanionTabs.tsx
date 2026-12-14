import './companion-tabs.css'

type Props = {
  insects: boolean
  onChange: (insects: boolean) => void
  beastCount: number
  guCount: number
  subtitle: string
}

function Crest({ cicada = false }: { cicada?: boolean }) {
  return <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.6"
    strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {[false, true].map(mirror => <g key={String(mirror)} transform={mirror ? 'translate(48 0) scale(-1 1)' : undefined}>
      {cicada ? <>
        <path d="M24 10c-5 0-7 4-5 8l5 5M20 11l-5-5-3 1M19 16C13 11 6 12 2 9c0 10 4 18 13 18l5-7z"/>
        <path d="M19 18 5 13l9 10M10 15l1 5M12 27c-3 4-3 9-2 12 5-1 8-6 10-12M24 43c-3-3-5-10-4-15l4-5M20 29l4 2m-3 3 3 2"/>
        <path fill="currentColor" stroke="none" d="M24 5l-2 4h2v-4zm0 10-3 1 3 4zM24 24l-3 3 3 2z"/>
      </> : <>
        <path d="M24 12c-7 0-10-4-15-9l1 11-6-4c0 6 2 10 6 13l-6 1c6 4 4 9 14 12l6 7"/>
        <path d="m13 11 7 7 4 7m-13-1 5 3 4-1-9-7M9 27l6 4 1 4m3 1 5-3"/>
        <path fill="currentColor" stroke="none" d="M24 14l-2 3 2 5zm-11 7 6 2 1 3-4-1zm11 9-4-1 4 5z"/>
      </>}
    </g>)}
  </svg>
}

export function CompanionTabs({ insects, onChange, beastCount, guCount, subtitle }: Props) {
  return <div className="companion-heading">
    <div className="companion-tabs" role="group" aria-label="灵兽分区">
      <button type="button" aria-pressed={!insects} onClick={() => onChange(false)}>
        <Crest /><span>灵兽</span><small>{beastCount}</small>
      </button>
      <button type="button" className="gu-tab" aria-pressed={insects} onClick={() => onChange(true)}>
        <Crest cicada /><span>蛊虫</span><small>{guCount}</small>
      </button>
    </div>
    <p>{subtitle}</p>
  </div>
}
