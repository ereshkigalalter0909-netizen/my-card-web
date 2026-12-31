import { placeStatus, type Chronicle } from './worldEvents'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { ArrowLeft, Crosshair, Maximize, Minus, Plus, Search, X } from 'lucide-react'
import { PortraitFace } from './SceneCast'
import type { ZhutianGameState } from './gameState'
import { atlasDetails, indexAtlas, locate, realmPlaces, mapRealm, spiritPlaces, spiritLandmarks, type AtlasLayer, type Place } from './atlas'
import { atlasPixels, sheetPixels, atlasTiles } from './atlas-tiles'
import { domainPaths, spiritPaths, demonPaths, immortalPaths, scrolls } from './atlas-zones'
import './atlas.css'

const W=1672, H=941
const layerNames:Record<AtlasLayer,string> = {凡界:'凡界舆图',灵界:'灵界舆图',水下:'钧天溟海底',魔界:'魔界舆图',仙界:'仙界舆图'}
const layers:AtlasLayer[] = ['凡界','灵界','水下','魔界','仙界']
type Point = {x:number;y:number}
// Clearance below a gate for the market stalls, docks or terrace in the painting.
const frontage:Record<string,number> = {百毒城:26, 洛水城:23, 鎏沙梵天城:18, 天澜城:15, 清和仙都:13}
const center = {x:W/2,y:H/2}
const clamp = (n:number,min:number,max:number) => Math.max(min,Math.min(max,n))
function gesture(points: Map<number,Point>) {
  const [a,b] = [...points.values()]
  return b ? {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)} : {...a,d:0}
}
type Props = {chronicle?:Chronicle;state:ZhutianGameState;opening:number;flags:Record<string,unknown>;onClose:()=>void}

export function MortalAtlas({chronicle,state,opening,flags,onClose}:Props) {
  const modal = useRef<HTMLDialogElement>(null)
  const seaOutline=useRef<SVGPathElement>(null)
  const wheelUntil=useRef(0)
  const board = useRef<HTMLDivElement>(null)
  const [selected,select] = useState<Place>()
  const [hover,setHover] = useState<Place>()
  const [finding,setFinding]=useState(false)
  const [person,setPerson]=useState('')
  const [layer,setLayer]=useState<AtlasLayer>(()=>{
    const realm=state.世界定位.当前界域
    if(realm==='灵界') return locate(state,spiritLandmarks)?.layer ?? '灵界'
    return realm==='魔界' || realm==='仙界' ? realm : '凡界'
  })
  const realm=mapRealm(layer)
  const underwater=layer==='水下'
  const allPlaces=realmPlaces[realm]
  const places=allPlaces.filter(p=>p.layer===layer)
  const paths={凡界:domainPaths,灵界:spiritPaths,魔界:demonPaths,仙界:immortalPaths}[realm]
  const domains=places.filter(p=>p.major).map(p=>({p,d:paths[p.name]}))
  const index=useMemo(()=>indexAtlas(state,flags,realm),[state,flags,realm])
  const here = locate(state,index.landmarks)
  const info=useMemo(()=>selected && atlasDetails(selected,state,flags,index),[selected,state,flags,index])
  const [size,resize] = useState({w:0,h:0})
  const [camera,setCamera] = useState({...center,zoom:0})
  const views=useRef<Partial<Record<AtlasLayer,typeof camera>>>({})
  const pointers = useRef(new Map<number,Point>())
  const dragged = useRef(false)
  const {w,h}=size
  const fit = Math.min(w/W,h/H)
  const threshold = Math.max(.72,fit*1.4)
  const near = Math.max(2.15, Math.min(3.95,fit*2.5),threshold*1.18)
  const pixels=underwater ? atlasPixels : sheetPixels[realm]
  const limit = Math.max(pixels.w/W,fit*1.95)
  function view(current: typeof camera) {
    const scale = clamp(current.zoom || fit,fit,limit)
    function offset(position:number,length:number,extent:number) {
      if (extent*scale <= length) return (length-extent*scale)/2
      return clamp(length/2-position*scale,length-extent*scale,0)
    }
    return {scale,left:offset(current.x,w,W),top:offset(current.y,h,H)}
  }
  const {scale,left,top} = view(camera)
  const detail = underwater || scale >= threshold
  const lit=detail ? undefined : hover
  function highlight(p:Place,kind:string) {
    if(kind!=='touch' && !pointers.current.size) setHover(p)
  }
  const offsetY=(p:Place,zoom=scale)=>p.major?0:Math.max(18,(frontage[p.name]??0)*zoom)
  const tagHeight=(p:Place)=>24+p.name.length*19
  const compact = w<=650 && h>480
  // The card and the camera share the same bounds, including on narrow tablets.
  const cardWidth=compact ? Math.min(420,w-52) : Math.min(w*.45,clamp(w*.34,430,570))
  const gutter=compact ? 20 : Math.min(126,w*.2)
  const cardLeft=Math.min(w*.62-cardWidth/2,w-cardWidth-gutter)
  const siteY=selected ? selected.y*scale+top : 0
  const above=compact && siteY>h*.47
  const reserveTag=compact && realm==='仙界' && selected && !selected.major
  // A site near the southern edge cannot be panned to the top of a phone.
  // Cap the card at the free space on its side of the marker.
  const clearance=reserveTag ? offsetY(selected)+tagHeight(selected)+90
    : above ? 116 : 146+(selected ? offsetY(selected) : 0)
  const cardHeight=compact && selected
    ? clamp((above ? siteY : h-siteY)-clearance, 110, h*.56)
    : undefined
  const showTiles = !underwater && detail && scale*window.devicePixelRatio > (realm==='凡界' ? 1.8 : 2.5)
  // A region card belongs to the overview, a site card to the detail plate.
  if (selected && selected.major === detail) select(undefined)
  function move(from:Point,to:Point,factor:number) {
    setCamera(current=>{
      const previous=view(current)
      const zoom=clamp(previous.scale*factor,fit,limit)
      return {
        x:(from.x-previous.left)/previous.scale+(w/2-to.x)/zoom,
        y:(from.y-previous.top)/previous.scale+(h/2-to.y)/zoom,
        zoom,
      }
    })
  }
  function zoomBy(factor:number) {
    const mid={x:w/2,y:h/2}
    move(mid,mid,factor)
  }
  function focus(p:Place,who='') {
    if (layer!==p.layer) {
      views.current[layer]=camera
      setLayer(p.layer)
    }
    setHover(undefined)
    setFinding(false)
    setPerson(who)
    select(p)
    if (p.major) {
      // Explicit region lookups (including people) can still show the overview card.
      setCamera({...center,zoom:0})
      return
    }
    // Leave room for the top and bottom controls at the map boundaries.
    const zoom=Math.min(limit,Math.max(scale,near,110/Math.min(p.y,H-p.y)))
    if (compact) {
      const south=h-(H-p.y)*zoom > h*.27
      const targetY=south ? Math.min(h*.73,h-132-offsetY(p,zoom)) : h*.22
      setCamera({x:p.x,y:p.y+(h/2-targetY)/zoom,zoom})
    } else {
      // An eastern marker that cannot pan left of the card fits on its right.
      const east=w-(W-p.x)*zoom > cardLeft-80
      const targetX=east ? (cardLeft+cardWidth+w)/2 : cardLeft*.62
      setCamera({x:p.x+(w/2-targetX)/zoom,y:p.y,zoom})
    }
  }
  function switchLayer(next:AtlasLayer,fromWheel=false) {
    if (next===layer) return
    // The sea floor is a separate chart. Keep each chart's zoom and centre.
    if (!fromWheel && selected?.name.startsWith('潮汐皇城') && mapRealm(next)==='灵界') {
      const gate=spiritPlaces.find(p=>p.layer===next && p.name.startsWith('潮汐皇城'))
      if (gate) return focus(gate)
    }
    views.current[layer]=camera
    setLayer(next)
    setHover(undefined)
    setFinding(false)
    setPerson('')
    select(undefined)
    setCamera(fromWheel && next==='水下' ? {...center,zoom:0} : views.current[next] ?? {...center,zoom:0})
  }
  function pickLabel(p:Place) {
    setHover(undefined)
    if (p.major) {
      setFinding(false)
      setPerson('')
      select(undefined)
      setCamera({x:p.x,y:p.y,zoom:near})
      return
    }
    const x=left+p.x*scale
    if (!detail || compact || (x>cardLeft-80 && x<cardLeft+cardWidth+80)) {
      focus(p)
    } else {
      setPerson('')
      select(p)
    }
  }
  useLayoutEffect(()=>{
    const dialog=modal.current!, node=board.current!
    dialog.showModal()
    const observer=new ResizeObserver(()=>resize({w:node.clientWidth,h:node.clientHeight}))
    observer.observe(node)
    return ()=>{observer.disconnect();dialog.close()}
  },[])
  useEffect(()=>{
    const el=board.current!
    const wheel=(e:WheelEvent)=>{
      e.preventDefault()
      if (performance.now()<wheelUntil.current || !e.deltaY) return
      const rect=el.getBoundingClientRect()
      const pos={x:e.clientX-rect.left,y:e.clientY-rect.top}
      const point=new DOMPoint((pos.x-left)/scale,(pos.y-top)/scale)
      // Only a further wheel step over open water at full zoom crosses the surface.
      const dive=layer==='灵界' && scale>=limit-.01 && e.deltaY<0 && seaOutline.current?.isPointInFill(point)
      const ascend=underwater && scale<=fit+.001 && e.deltaY>0
      if (dive || ascend) {
        wheelUntil.current=performance.now()+400
        switchLayer(dive ? '水下' : '灵界',true)
        return
      }
      const delta=e.deltaY*(e.deltaMode===1 ? 16 : e.deltaMode===2 ? h : 1)
      move(pos,pos,Math.exp(-clamp(delta,-180,180)*.0018))
    }
    el.addEventListener('wheel',wheel,{passive:false})
    return ()=>el.removeEventListener('wheel',wheel)
  })
  const points=pointers.current
  const driftX=scale ? (left+W*scale/2-w/2)/scale : 0
  const driftY=scale ? (top+H*scale/2-h/2)/scale : 0
  const labelX=(p:Place)=>{
    const pad=p.name.length*8+15
    return detail ? p.x*scale : clamp(p.x*scale,pad,W*scale-pad)
  }
  const labelY=(p:Place)=>detail ? p.y*scale : clamp(p.y*scale,15,H*scale-15)
  // Keep the diamond anchored even when there is only room for the pin.
  const tags=new Map<Place,{above:boolean;folded:boolean;height:number}>()
  const occupied:{x:number;start:number;end:number}[]=[]
  // Show individual halls and courtyards only once their markers have room.
  const showSite=(p:Place)=>realm!=='仙界' || p.kind!=='C' || p===selected || p===here || scale>=Math.max(1.85,threshold*1.12)
  const sites=detail ? places.filter(p=>!p.major && showSite(p)) : []
  const visible: Place[]=[]
  // Reserve label space in screen pixels, including when the map is zoomed out.
  for(const p of new Set([selected,here,...places.filter(p=>p.major),...places.filter(p=>p.kind==='A'),...places])) {
    if (!p || p.layer!==layer || p.major === detail || !showSite(p)) continue
    if (detail) {
      const x=labelX(p), y=labelY(p)
      if (x+left < -18 || x+left > w+18 || y+top < -12 || y+top > h+12) continue
      const height=tagHeight(p)
      const gap=offsetY(p)
      // Keep the water palace and the eye of the sea readable below the capital on phones.
      const besideCard=reserveTag && p===selected
      const preferAbove=besideCard ? above : underwater && compact && p.name==='潮汐皇城'
      const options=[preferAbove,!preferAbove].map(above=>{
        const start=above ? y-gap-height : y+gap
        const end=start+height
        const fits=start+top>=(x+left<380 ? 78 : 14) && end+top<=h-(x+left<220 ? 78 : 14)
          && x+left>=22 && x+left<=w-22
        const free=fits && !sites.some(q=>q!==p && Math.abs(x-labelX(q))<27 &&
          labelY(q)>Math.min(y,start)-12 && labelY(q)<Math.max(y,end)+12) &&
          !occupied.some(q=>Math.abs(x-q.x)<38 && start<q.end+8 && end>q.start-8)
        return {above,start,end,fits,free}
      })
      const tag=besideCard ? options[0] : options.find(o=>o.free) ?? options.find(o=>o.fits) ?? options[0]
      const minScale=p.kind==='A' ? threshold : ['C','T'].includes(p.kind) ? threshold*1.12 : threshold*1.43
      const folded=p!==selected && p!==here && (!tag.free || (!underwater && scale<minScale))
      if(!folded) occupied.push({x,start:tag.start,end:tag.end})
      tags.set(p,{above:tag.above,folded,height})
    } else if(p!==selected && visible.some(q=>
      Math.abs(labelY(q)-labelY(p)) < (w<=650 ? 27 : 56) &&
      Math.abs(labelX(q)-labelX(p)) < (q.name.length+p.name.length)*8+(w<=650 ? 9 : 42)
    )) continue
    visible.push(p)
  }
  return <dialog ref={modal} className="mortal-atlas" aria-label={layerNames[layer]}
    onCancel={e=>{e.preventDefault();if(finding)setFinding(false);else if(selected)select(undefined);else onClose()}}>
    <div className="atlas-board" ref={board} tabIndex={0} aria-label="拖动舆图，滚轮或双指缩放"
      onKeyDown={e=>{
        const delta:Record<string,number[]>={ArrowLeft:[-100,0],ArrowRight:[100,0],ArrowUp:[0,-100],ArrowDown:[0,100]}
        const d=delta[e.key]
        if(d){e.preventDefault();move({x:d[0],y:d[1]},{x:0,y:0},1)}
      }}
      onPointerDown={e=>{
        if(e.button!==0)return
        if(e.pointerType==='touch')setHover(undefined)
        if(finding)setFinding(false)
        if(!points.size)dragged.current=false
        points.set(e.pointerId,{x:e.clientX,y:e.clientY})
        if(points.size>1)dragged.current=true
        ;(e.target as Element).setPointerCapture(e.pointerId)
      }}
      onPointerMove={e=>{
        const old=points.get(e.pointerId)
        if(!old || (!dragged.current && Math.hypot(old.x-e.clientX,old.y-e.clientY)<5))return
        dragged.current=true
        setHover(undefined)
        const before=gesture(points)
        points.set(e.pointerId,{x:e.clientX,y:e.clientY})
        const after=gesture(points)
        move(before,after,before.d?after.d/before.d:1)
      }}
      onLostPointerCapture={e=>points.delete(e.pointerId)}
      onPointerUp={e=>points.delete(e.pointerId)} onPointerCancel={e=>points.delete(e.pointerId)}
      onClickCapture={e=>{if(e.detail && dragged.current)e.stopPropagation()}}
      onClick={e=>{if(e.target===e.currentTarget)select(undefined)}}>
      <div className="atlas-land" data-layer={layer} data-detail={detail} style={{width:W*scale,height:H*scale,transform:'translate3d('+Math.round(left)+'px,'+Math.round(top)+'px,0)'}}>
        <AtlasArt key={layer} layer={layer} detail={detail} width={w} height={h} />
        {showTiles && atlasTiles(left,top,W*scale,H*scale,w,h,realm).map(t=>
          <img key={t.src} src={t.src} alt="" decoding="async" draggable={false} className="atlas-tile"
            style={{left:t.x/pixels.w*W*scale,top:t.y/pixels.h*H*scale,
              width:t.w/pixels.w*W*scale,height:t.h/pixels.h*H*scale}}
            onLoad={e=>{e.currentTarget.dataset.ready='true'}} />)}
        <svg aria-hidden="true" className="atlas-layers" viewBox="0 0 1672 941" preserveAspectRatio="none">
          <defs>
            <path ref={seaOutline} d={spiritPaths.钧天溟海域}/>
            <g id="atlas-vapour" stroke="#a06c41" strokeWidth=".8" fill="#f6dfb0">
              <path d="M0 34Q20 31 41 29C30 22 54 16 66 23C60 13 78 8 91 15C101 0 137 0 140 15C151 10 174 14 169 23Q199 30 243 28C185 40 124 33 101 41C69 50 57 37 0 34Z"/>
              <path fill="none" d="M12 34Q73 32 84 37C117 45 127 16 100 20C83 22 102 36 109 27M50 29C80 32 90 27 76 22M92 15Q125 4 129 25Q134 35 162 31L210 30M138 20Q156 14 161 24Q150 28 135 25M56 34Q86 32 96 36"/>
            </g>
          </defs>
          <g transform={'translate('+driftX*.035+' '+driftY*.026+')'} opacity=".14">
            <use href="#atlas-vapour" x="395" y="219"/>
            <use href="#atlas-vapour" x="1044" y="348" />
            <use href="#atlas-vapour" x="170" y="698" />
          </g>
          <g transform={'translate('+driftX*.085+' '+driftY*.075+') scale(1.35)'} opacity=".12">
            <use href="#atlas-vapour" x="779" y="475"/>
            <use href="#atlas-vapour" x="-58" y="105"/>
            <use href="#atlas-vapour" x="376" y="599"/>
          </g>
        </svg>
        {!detail && <svg aria-hidden="true" className="atlas-zones" viewBox={realm!=='凡界'?'0 0 1672 941':'0 40 1366 770'} preserveAspectRatio="none">
          <defs>
            <linearGradient id="atlas-gilding" x2="100%" y2="28%" spreadMethod="reflect" gradientUnits="userSpaceOnUse" gradientTransform="scale(.09)">
              <stop stopColor="#bf772b"/>
              <stop offset=".42" stopColor="#ffdf83"/>
              <stop offset=".58" stopColor="#fff3ba"/>
              <stop offset="1" stopColor="#da9433"/>
            </linearGradient>
            <g id="atlas-scroll" stroke="#ffe098" strokeLinecap="round" fill="none">
              <path d="M-41 0 C-21 0 -23 -9 -8 -9 C6 -9 2 -19 14 -16 C23 -14 19 -4 13 -6 C8 -7 12 -13 15 -10 M-27 0 Q-20 -6 -9 -6 C5 -6 1 -13 9 -14 M18 -6 C28 -9 25 -1 42 0 M-10 0 Q-1 10 9 0" />
              <path d="M-5 0 Q0 -2 2 -6 Q4 -2 9 0 Q4 2 2 5 Q0 2 -5 0" fill="#ffc95c"/>
              <circle cx="-13" cy="-3" r="1"/><circle cx="25" cy="-10" r=".8"/>
            </g>
          </defs>
          {domains.map(({p,d})=><g className="atlas-domain" key={p.name} data-lit={lit===p}>
            <path className="atlas-boundary" d={d} data-site={p.name}
              onPointerEnter={e=>highlight(p,e.pointerType)} onPointerLeave={()=>setHover(undefined)}
              onClick={e=>{if(e.nativeEvent instanceof PointerEvent && e.nativeEvent.pointerType==='touch')select(undefined);else pickLabel(p)}}/>
            <path d={d} stroke="#632e0c" strokeWidth="2.9"/>
            <path d={d} stroke="url(#atlas-gilding)" strokeWidth="1.65"/>
            {scrolls[p.name]?.map(([x,y,angle])=><use key={x} href="#atlas-scroll" transform={`translate(${x} ${y}) rotate(${angle})`}/>)}
          </g>)}
        </svg>}
        {visible.map(p=><button key={p.name} className="atlas-label" data-major={p.major} aria-pressed={selected===p}
          data-lit={lit===p} onPointerEnter={detail?undefined:e=>highlight(p,e.pointerType)} onPointerLeave={detail?undefined:()=>setHover(undefined)}
          onFocus={e=>{if(!detail && e.currentTarget.matches(':focus-visible')) setHover(p)}} onBlur={()=>setHover(undefined)}
          data-above={tags.get(p)?.above} data-folded={tags.get(p)?.folded} aria-label={p.name}
          data-here={detail && here===p} style={{left:Math.round(labelX(p)),top:Math.round(labelY(p))}}
          onClick={()=>pickLabel(p)}>{p.major ? p.name : <>
            <span className="atlas-pin" aria-hidden="true" />
            <span className="atlas-tag" style={{height:tags.get(p)?.height,'--gap':offsetY(p)+'px'} as CSSProperties}>{p.name}</span>
          </>}</button>)}
      </div>
      <div className="atlas-mist" style={{transform:'translate3d('+(left+w/2)*.038+'px,'+(top+h/2)*.045+'px,0)'}}/>
    </div>
    <header className="atlas-head">
      <button onClick={onClose} aria-label="收起地图"><ArrowLeft size={18}/></button>
      <select className="ink-title atlas-layer-choice" aria-label="切换舆图" value={layer} onChange={e=>switchLayer(e.target.value as AtlasLayer)}>
        {layers.map(key=><option key={key} value={key}>{layerNames[key]}</option>)}
      </select>
      <select aria-label="寻访地点" value={selected?.name??''} onChange={e=>{const p=allPlaces.find(p=>p.name===e.target.value);if(p)focus(p);else select(undefined)}}>
        <option value="">寻访地点</option>
        {[...new Set(allPlaces.map(p=>p.region))].map(r=><optgroup key={r} label={r}>
          {allPlaces.filter(p=>p.region===r).map(p=><option key={p.name}>{p.name}</option>)}
        </optgroup>)}
      </select>
      <button aria-expanded={finding} onClick={()=>{setFinding(!finding);select(undefined)}}><Search size={15}/>寻人</button>
    </header>
    {finding && <AtlasFinder index={index} onPick={focus} />}
    <div className="atlas-controls">
      {here && <button title="我的位置" onClick={()=>focus(here)}><Crosshair/></button>}
      <button title="放大" onClick={()=>zoomBy(detail ? 1.3 : near/scale)}><Plus/></button>
      <button title="缩小" onClick={()=>zoomBy(1/1.3)}><Minus/></button>
      <button title="查看全图" onClick={()=>{setFinding(false);select(undefined);setCamera({...center,zoom:0})}}><Maximize/></button>
      {realm==='灵界' && <button className="atlas-dive" title={underwater?'缩至全图后继续滚轮缩小，可返回海面':'对准钧天溟海域，放至最大后继续滚轮放大可下潜'} onClick={()=>switchLayer(underwater?'灵界':'水下')}>
        {underwater?'浮上海面':'下潜钧天溟'}
      </button>}
    </div>
    {selected && info && <AtlasCard status={chronicle ? placeStatus(chronicle,selected.name) : ''} key={selected.name+person} initial={person} above={above}
      style={{left:cardLeft,width:cardWidth,maxHeight:cardHeight}} place={selected} opening={opening} close={()=>select(undefined)}
      info={info}/>}
  </dialog>
}

const hdPlates={
  凡界:['/ornaments/atlas-realms-hd.webp','/ornaments/atlas-detail-hd.webp?v=4'],
  灵界:['/ornaments/atlas-spirit/realms-hd.webp?v=2','/ornaments/atlas-spirit/detail-hd.webp?v=2'],
  魔界:['/ornaments/atlas-demon/realms-hd.webp','/ornaments/atlas-demon/detail-hd.webp'],
  仙界:['/ornaments/atlas-immortal/realms-hd.webp?v=2','/ornaments/atlas-immortal/detail-hd.webp?v=2'],
}

function AtlasArt({layer,detail,width,height}:{layer:AtlasLayer;detail:boolean;width:number;height:number}) {
  // Only load high-resolution plates inside the atlas. The lighter CSS copies
  // stay visible on slow connections or if the large file can't be decoded.
  const [nearReady,setNearReady]=useState(false)
  const [farReady,setFarReady]=useState(false)
  const wide=Math.min(width,height*W/H)*window.devicePixelRatio > 1550
  const saveData=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData
  if(layer==='水下') return !saveData && (wide || detail) ? <img className="atlas-plate" alt="" decoding="async" draggable={false}
    src="/ornaments/atlas-spirit/sea-hd.webp" onLoad={()=>setNearReady(true)} data-show={nearReady}/> : null
  return <>
    {wide && !saveData && <img className="atlas-plate" alt="" decoding="async" draggable={false}
      src={hdPlates[layer][0]} fetchPriority={detail?'low':'high'}
      onLoad={()=>setFarReady(true)} data-show={farReady}/>}
    <div className="atlas-plate atlas-preview" data-show={detail} />
    {(detail || nearReady) && <img className="atlas-plate" alt="" decoding="async" draggable={false}
      src={hdPlates[layer][1]} fetchPriority={detail?'high':'low'}
      onLoad={()=>setNearReady(true)} data-show={detail && nearReady}/>}
  </>
}

function AtlasFinder({index,onPick}:{index:ReturnType<typeof indexAtlas>;onPick:(p:Place,n:string)=>void}) {
  const [query,setQuery]=useState('')
  const term=query.trim()
  const aliases=[...index.aliases ?? []]
  const matches=[...index.byPerson].filter(([name])=>name.includes(term) || index.variants.get(name)?.includes(term)
    || aliases.some(([alias,person])=>person===name && alias.includes(term)))
  return <section className="atlas-finder" aria-label="寻人">
    <input autoFocus type="search" placeholder="输入人物姓名" aria-label="人物姓名" value={query}
      onChange={e=>setQuery(e.target.value)}/>
    <div>
      {matches.map(([name,links])=><div key={name}>
        <b>{name}</b>
        {links.map(({place,source})=><button key={place.name} onClick={()=>onPick(place,name)}>
          <span>{place.name}</span><small>{source}</small>
        </button>)}
      </div>)}
      {!matches.length && <p>暂无相关人物</p>}
    </div>
  </section>
}

function AtlasCard({status,place,initial,above,style,opening,info,close}:{status:string;initial:string;above:boolean;style:CSSProperties;place:Place;opening:number;info:ReturnType<typeof atlasDetails>;close:()=>void}) {
  const [name,setName]=useState(initial)
  const active=info.associations.has(name)?name:info.people[0]
  const location=info.associations.get(active)
  const faces=useRef<HTMLDivElement>(null)
  const viewer=useRef<HTMLDialogElement>(null)
  const [portrait,setPortrait]=useState('')
  useLayoutEffect(()=>{
    const group=faces.current
    const chosen=group?.querySelector<HTMLElement>('[aria-pressed=true]')
    if(initial && group && chosen) group.scrollTop=chosen.offsetTop-group.offsetTop
  },[initial])
  return <aside className="atlas-card" data-above={above} style={style} aria-label="地点详情">
    <div className="atlas-card-head">
      <small>{place.layer==='凡界'?'苍玄界':layerNames[place.layer]}　／　{place.region}</small>
      <button className="atlas-close" aria-label="关闭地点详情" onClick={close}><X size="1.2em"/></button>
    </div>
    <div className="atlas-card-content">
      <h2 className="ink-title">{place.name}</h2>
      <p>{place.description}</p>
      {status && <p className="chronicle-alert">{status}</p>}
      <h3>关联人物　{info.people.length}</h3>
      {!info.people.length && <p>暂无关联人物</p>}
      <div className="atlas-faces" ref={faces}>{info.people.map(n=><button key={n} title={n} aria-label={n} aria-pressed={n===active} onClick={e=>{
        setName(n)
        // Use the displayed portrait, including save-specific overrides. Initials only select the person.
        const image=e.currentTarget.querySelector('img')
        if(image){
          setPortrait(image.currentSrc || image.src)
          viewer.current?.showModal()
        }
      }}>
        <span className="atlas-face-frame"><PortraitFace key={info.variants.get(n) ?? n} opening={opening} name={n} variant={info.variants.get(n)}/></span>
        <span className="atlas-face-name">{n}</span>
      </button>)}</div>
      {location && <p className="atlas-who"><strong>{active}</strong> <small>{location.source} · {location.place.name}</small></p>}
      <h3>任务与见闻　{info.tasks.length}</h3>
      {info.tasks.map(([title,t])=><details key={title} className="atlas-task">
        <summary>
          <span className="atlas-task-title">{title}</span>
          <small>{t.status}</small>
        </summary>
        <p>{t.hint}</p>
      </details>)}
      {!info.tasks.length && <p>暂无当地任务记录</p>}
    </div>
    <dialog className="atlas-portrait" ref={viewer} aria-label={active+'的立绘'}
      onCancel={e=>e.stopPropagation()} onClose={()=>setPortrait('')}
      onClick={e=>{if(e.target===e.currentTarget)e.currentTarget.close()}}>
      <div className="atlas-portrait-frame">
        {portrait && <img src={portrait} alt={active+'的立绘'} referrerPolicy="no-referrer" onError={()=>viewer.current?.close()}/>}
        <header><span className="ink-title">{active}</span>
          <button className="atlas-close" aria-label="关闭立绘" onClick={()=>viewer.current?.close()}><X size={22}/></button>
        </header>
      </div>
    </dialog>
  </aside>
}
