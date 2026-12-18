import { useId } from 'react'

const points = Array.from({ length: 8 }, (_, index) => index * 45)

export function CangxuanBrandSeal({ text = '苍玄' }: { text?: '苍玄' | '诸天' }) {
  const lacquer = useId()
  return <svg className="brand-emblem" viewBox="0 0 52 52" aria-hidden="true">
    <defs>
      <linearGradient id={lacquer} x2="1" y2="1">
        <stop stopColor="#a64337" />
        <stop offset="1" stopColor="#661b22" />
      </linearGradient>
    </defs>
    <path d="m6 4 12 1 10-1 17 2 3 4-1 13 1 10-2 13-5 2-9-1-12 1-14-2-2-4 1-13-1-9z" fill={`url(#${lacquer})`} />
    <g fill="none" stroke="#e1b77e" strokeLinecap="round">
      <path d="m7.5 7 13 .8 10-.7 12 1 2.7 3-.8 12 .8 10-1.4 10.5-3 1.6-10.6-.7-11.3.8-10.1-1.4L7 41l.9-11.6-1-10.2z" strokeWidth="1.15" />
      <path d="m10.5 10 10 .6 10-.5 10.5 1 1.1 2-.6 10 .7 10.3-1 7.9-2.5 1.1-8.3-.7-10.8.7-8.8-1.3-1-2 .8-9.7-.8-10.5z" opacity=".46" strokeWidth=".65" />
      <path d="M7 14l2-3m33 23 2-3M11 42l3 .6m24-34 3 .4" opacity=".8" strokeWidth=".9" />
    </g>
    <g className="brand-emblem-script" textAnchor="middle" fill="#f9e1b6">
      <text x="26" y="24.5">{text[0]}</text>
      <text x="26" y="39.5">{text[1]}</text>
    </g>
  </svg>
}

export function CrimsonSunDisc() {
  const id = useId()
  return <svg className="sun-disc" viewBox="0 0 440 440" aria-hidden="true">
    <defs><radialGradient id={id}><stop stopColor="#ea8260"/><stop offset=".77" stopColor="#ad382b"/><stop offset="1" stopColor="#742323"/></radialGradient></defs>
    <circle cx="220" cy="220" r="171" fill={`url(#${id})`}/>
    <g fill="none" stroke="#f1c689" opacity=".52">
      {[149, 171, 176, 192, 200].map(r => <circle key={r} cx="220" cy="220" r={r} />)}
      <circle cx="220" cy="220" r="184" strokeDasharray="1 7" strokeWidth="2"/>
      <g className="sun-ticks">{Array.from({ length: 48 }, (_, index) => <path key={index} transform={`rotate(${index * 7.5} 220 220)`} d={index % 6 === 0 ? 'M220 16v28m-4-18 4-4 4 4-4 4Z' : 'M220 23v7'}/>)}</g>
      <path d="M75 252q35-18 60 0t64 0 77 0 89 0M89 267q28-13 52 0t62 0 76 0 69 0M117 282q30-11 65 0t72 0 69 0"/>
    </g>
    <g fill="#ffd49b" opacity=".67"><circle cx="188" cy="127" r="2"/><circle cx="245" cy="105" r="2"/><circle cx="280" cy="144" r="2.5"/><path d="m188 127 57-22 35 39" stroke="#ffd49b" fill="none" strokeDasharray="2 4"/></g>
  </svg>
}

export function FlyingSwordAccent() {
  return <div className="sword-accent" aria-hidden="true">
    <svg className="sword-trail" viewBox="0 0 320 214">
      <g fill="none" stroke="#cda06a" strokeLinecap="round">
        <path d="M11 191Q139 129 302 77M52 196q111-62 252-95" opacity=".21" />
        <path d="M28 190q116-61 229-90m-95 43 74-28" strokeDasharray="18 7 3 7" opacity=".49" />
        <path d="M142 171q64-36 132-48" stroke="#b17f5c" opacity=".24" />
      </g>
    </svg>
    <img className="sword-art" src="/ornaments/cangxuan-jian.webp" alt="" draggable={false} />
  </div>
}

export function BrushStrokeDivider() {
  return <svg className="brush-divider" viewBox="0 0 480 7" preserveAspectRatio="none" aria-hidden="true">
    <path d="M1 4 53 2l66 1 63-2 123 1 81-1 93 3-76 1-31-1-97 1-136-1-70 2Z" fill="currentColor" opacity=".35"/>
    <path d="M27 5h63m21-2h113m14 1h23m18-1h90m25 2h55M0 6h58m66-1h53m160 1h36" stroke="currentColor" opacity=".5" strokeDasharray="11 2 23 8"/>
  </svg>
}
export function CloudThunderFrame() {
  return <span className="cloud-corners" aria-hidden="true">{[0,1,2,3].map(corner => <svg key={corner} viewBox="0 0 54 54"><g fill="none" stroke="currentColor"><path d="M2 53V18Q2 2 18 2h35M7 46V21q0-14 14-14h24M12 37c0-7 8-5 8-11 0-4-9-3-6-9 3-7 14 0 18-5h14M17 37v-4h12v-7h-4v5m9-10h7v-5h7"/><path d="m9 11 3-3 3 3-3 3Z" fill="currentColor"/></g></svg>)}</span>
}

export function WaveMountainBackdrop() {
  const id = useId()
  return <svg className="wave-abyss" viewBox="0 0 1320 133" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    <defs><g id={id} fill="none" stroke="currentColor"><path d="M-10 115C9 91 40 96 53 68c9-18 35-16 39 0 4 12-15 23-22 9-3-6 3-12 9-9 6 7-4 9-4 5M-10 127q31-33 58-19t49-7 72-18 52 28m-10-13q-42-31-75-9M0 133q24-24 50-15t50-7 71-15 51 23"/><path d="m14 106 21-54 12-12 8-19 11 7 13 23m-49 43 15-40 10-6 8-19" opacity=".8"/></g></defs>
    <path d="M0 133V102l74-15 37 5 78-24 68 26 57-8 72 16 113-21 42 3 73 22 95-31 71 13 64-17 100 21 73-35 72 33 77-11 54 24v30Z" fill="#12262b"/>
    <g fill="none" stroke="#788782" opacity=".34"><path d="m0 94 110-15 73-37 61 22 52-47 86 63 55-23 63 32 95-60 87 52 56-26 67 35 84-28 111 21 77-48 66 47 101-13"/><path d="m86 87 41-8 64-27 40 19m22 1 44-42 24 21m170 43 71-35 29-22 59 32m484-12 39 28"/></g>
    {Array.from({length:8},(_,i)=><use href={'#'+id} key={i} transform={`translate(${i*188-26} ${i%2*13})`}/>)}
  </svg>
}

export function ImperialSealBadge({ text }: { text: string }) {
  return <span className="imperial-seal"><svg viewBox="0 0 52 52" aria-hidden="true"><path d="m3 4 12-1 9 1 18-1 6 3 1 17-1 9 1 14-5 3-28-1-9 1-4-5 1-18-1-7Z" fill="#9d302d" stroke="#d89c69"/><path d="M8 9h36v34H8zM11 12h30v28H11z" fill="none" stroke="#f3c5a1" strokeDasharray="32 1 3 1"/></svg><span>{text}</span></span>
}

function inkOutline(radiusX: number, radiusY: number, phase: number) {
  const count = 104
  return Array.from({ length: count }, (_, index) => {
    const angle = index * 2 * Math.PI / count
    const lobes = .095 * Math.sin(angle * 5 + phase) + .07 * Math.cos(angle * 9 - phase)
    const raggedEdge = .042 * Math.cos(angle * 27 + phase) + .025 * Math.sin(angle * 41)
    const radius = 1 + lobes + raggedEdge
    const x = 63 + radiusX * Math.cos(angle) * radius
    const y = 23 + radiusY * Math.sin(angle) * radius
    return `${index === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`
  }).join('') + 'Z'
}

const inkHalo = inkOutline(57, 25, .36)
const inkFringe = inkOutline(52, 22, .73)
const inkCore = inkOutline(46, 18, .64)
const inkFibers = Array.from({ length: 64 }, (_, index) => {
  const angle = index * 2 * Math.PI / 64
  const spread = 1 + .11 * Math.sin(angle * 5 + .75) + .07 * Math.cos(angle * 9 - .73)
  const x = 63 + 54 * Math.cos(angle) * spread
  const y = 23 + 23 * Math.sin(angle) * spread
  const baseX = 63 + (x - 63) * .77
  const baseY = 23 + (y - 23) * .78
  const curl = Math.sin(angle * 7) * 6
  return `M${baseX.toFixed(1)} ${baseY.toFixed(1)}Q${(x - curl).toFixed(1)} ${(y + curl * .4).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}`
}).join('')

export function InkWashTab() {
  const id = useId()
  return <svg className="ink-wash-tab" viewBox="0 0 126 46" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <radialGradient id={id + '-halo'}>
        <stop offset=".48" stopColor="#0a0a0d" stopOpacity=".92" />
        <stop offset=".77" stopColor="#40301a" stopOpacity=".72" />
        <stop offset=".92" stopColor="#a77d42" stopOpacity=".45" />
        <stop offset="1" stopColor="#a77d42" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={id + '-fibers'}>
        <stop offset=".59" stopColor="#0b0b0e" stopOpacity="0" />
        <stop offset=".82" stopColor="#c19a5b" stopOpacity=".78" />
        <stop offset="1" stopColor="#c19a5b" stopOpacity="0" />
      </radialGradient>
    </defs>
    <path className="ink-wash-edge" d="m5 27 9-9 18-5 13-5 28-3 25 2 9-2 13 3-4 6 7 3-8 6-9 3 5 3-23 4-27 3-22 2-25 1 8-4-17 1 4-4-6 1Z" />
    <path className="ink-wash-core" d="m6 26 16-8 18-4 13-5 33-4 15 2 14 1 3 3-14 6 8-1-3 5-17 6-22 6-22 1-17 5 4-4-22 2 7-5-12 2 5-5-9 2Z" />
    <g className="ink-water">
      <path className="ink-water-halo" d={inkHalo} fill={`url(#${id}-halo)`} />
      <path className="ink-water-fringe" d={inkFringe} fill={`url(#${id}-halo)`} />
      <path className="ink-water-veins" d={inkFibers} fill="none" stroke={`url(#${id}-fibers)`} strokeLinecap="round" />
      <path className="ink-water-body" d={inkCore} fill="#040406" />
    </g>
    <path className="ink-wash-gold" d="m23 41 20-2 18 1 22-2 15-3m-17 5 15-2" fill="none" strokeLinecap="round" />
  </svg>
}
export function TaiXuAstrolabe({ value }: { value: number }) {
  return <svg className="astrolabe" viewBox="0 0 120 120" aria-hidden="true">
    <g fill="none" stroke="#d5be77">
      {[56,51,44,30].map(r=><circle key={r} cx="60" cy="60" r={r} opacity=".43"/>)}
      {points.map(angle=><g key={angle} transform={`rotate(${angle} 60 60)`}><path d="M54 10h12m-12 3h5m2 0h5m-12 3h12" strokeWidth="1.25"/><circle cx="60" cy="29" r="1.5" fill="#d5be77" stroke="none"/></g>)}
      <path d="M60 26 94 60 60 94 26 60Z" opacity=".4"/>
      <circle className="astrolabe-value" cx="60" cy="60" r="38" pathLength="100" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${value} 100`} transform="rotate(-90 60 60)"/>
    </g><text x="60" y="65" textAnchor="middle" fill="#f1d89d" fontSize="20" fontFamily="serif">{value}</text>
  </svg>
}
