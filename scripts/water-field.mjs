import { impacts, satellites } from './ink-drops.mjs'
// Orthographic view perpendicular to the surface. Distances use frame height
// on both axes, so the wavefront stays circular on wide and cropped screens.
export function pool(width, height, noise, fbm) {
  const clamp = x => Math.min(1,Math.max(0,x))
  function ease(x) { const t=clamp(x); return t*t*(3-2*t) }
  const size=width*height
  const field=()=>new Float32Array(size)
  const curls=field()
  const tint=field(), sky=field(), wave=field(), breeze=field()
  for(let i=0;i<size;i++){
    const x=(i%width-width/2)/height, y=(Math.floor(i/width)-height/2)/height
    const r=Math.sqrt(x*x+y*y)
    let u=x,v=y
    for(const scale of [4,8,16,32,64,128]){
      const p=noise(u*scale,v*scale+12), q=noise(u*scale+5,v*scale)
      u+=q*.39/scale
      v-=p*.39/scale
    }
    const swirl=fbm(10*u,10*v)
    curls[i]=.146*swirl+.059*fbm(31*u,31*v)
    tint[i]=fbm(5*u+13,5*v)
    sky[i]=.89-.26*ease((-y+.04+.13*x*x)*2)-.095*r*r+.018*noise(4*x,4*y)
    wave[i]=fbm(x*4+2,y*12+3)
    breeze[i]=fbm(x*5+19,y*11)
  }
  const depth=field(), nx=field(), ny=field(), sparkle=field()
  function packet(age,strength) {
    if(age<=0 || age>1.65)return null
    const front=.59*age**.84, band=.011+.014*age
    const amplitude=strength*Math.exp(-1.65*age)*ease(age/.045)
    return {front,band,amplitude}
  }
  function slopeAt(r,p){
    if(!p)return 0
    const q=(r-p.front)/p.band
    if(q>4 || q< -10)return 0
    return p.amplitude*Math.cos(q*2.16+.06*q*q)*Math.exp(-q*q*(q>0?.39:.055))
  }
  function impact(t,[cx,cy,start,scale],reveal) {
    const age=t-start
    if(age<=0)return
    const minor=scale<.09
    const weight=minor ? .15 : scale*2.9
    const first=reveal||scale<.02?null:packet(age,weight)
    const second=reveal||minor?null:packet(age-.38,weight*.44)
    const film=scale*(minor ? .77*(1-Math.exp(-age*8)):.24*(1-Math.exp(-age*8))+.54*Math.sqrt(age)+.041*age*age)
    const bloom=ease((age-.19)/1.75)
    const reach=Math.max(1.9*film,first?first.front+4*first.band:0,second?second.front+4*second.band:0)
    const x0=Math.max(0,Math.floor(cx*width-reach*height)),x1=Math.min(width,Math.ceil(cx*width+reach*height))
    const y0=Math.max(0,Math.floor((cy-reach)*height)),y1=Math.min(height,Math.ceil((cy+reach)*height))
    const lift=ease(age/.17)*(1-ease((age-.17)/.16))
    const bead=.006+.014*(1-ease((age-.21)/.18))
    const rebound=ease(age/.07)*(1-ease((age-.36)/.08))
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=y*width+x
      const u=(x-cx*width)/height, v=y/height-cy
      const r=Math.sqrt(u*u+v*v)+.000001
      if(r>reach)continue
      const a=u/r,b=v/r
      if(first||second){
        const rr=r*(1+.004*wave[i])
        const slope=slopeAt(rr,first)+slopeAt(rr,second)
        nx[i]+=slope*a
        ny[i]+=slope*b
      }
      const d=r/film
      if(d>1.9 || depth[i]>8)continue
      const eddy=curls[i]*(.15+1.32*bloom)
      const finger=d>.64 && d<1.35 && !minor ?
        noise(17*a+cx*9,17*b+cy*9)*.073+.035*noise(39*a,39*b):0
      const edge=d+finger*(1-bloom)*ease((d-.66)/.27)+eddy
      const filmDepth=ease((1.02-edge)/(.046+.18*bloom))
      const cloud=ease((.64+.58*bloom-d-eddy-.1*tint[i])/.54)
      const density=filmDepth*(.47+.18*age+.085*tint[i])+
        cloud*(.46+2.6*bloom)+.14/(1+550*(edge-.965)**2)
      depth[i]+=Math.max(0,density)*ease(age/.085)*(minor ? .68 : 1)
      if(r<.08 && !minor && age<.57 && !reveal){
        const radius=.029+.036*lift
        const base=weight*ease((radius-r)/.023)*ease(age/.04)*(1-ease((age-.24)/.33))
        depth[i]+=base*1.43
        sparkle[i]+=base*.5*ease((-a*.66-b*.75-.34)*1.7)/(1+((r-.67*radius)/.006)**2)
        const dot=ease((bead-r)/.0025)*rebound*weight
        const highlight=1/(1+((u+.33*bead)**2+(v+.4*bead)**2)/(.021*bead*bead))
        depth[i]+=dot*2
        sparkle[i]+=dot*(.024+.91*highlight+.11*(r/bead)**3)
      }
    }
  }
  const drops=[...impacts,...satellites.map(([x,y,r],i)=>[x,y,.31+i*.143,r])]
  for(let i=0;i<36;i++){
    const x=.5+.48*Math.sin(i*126.78), y=.5+.46*Math.cos(i*438.22)
    drops.push([x,y,.37+i*.047,.005+.009*(.5+.5*Math.sin(19*i))])
  }
  return (time,reveal)=>{
    const t=reveal?time*4.85:time
    depth.fill(0);nx.fill(0);ny.fill(0);sparkle.fill(0)
    for(const d of drops)impact(t,d,reveal)
    const freq=Math.cos(time*1.35), drift=Math.sin(time*1.35)
    const buf=Buffer.allocUnsafe(size)
    for(let i=0;i<size;i++){
      const fade=ease((t+.11*tint[i]-3.08)/1.32)
      const trans=Math.exp(-depth[i])*(1-fade)
      if(reveal){buf[i]=Math.round(255*(1-trans));continue}
      const surface=sky[i]+.014*(wave[i]*freq+breeze[i]*drift)
      const normal=.55*nx[i]+.84*ny[i]
      const light=.23*normal-.116*(nx[i]**2+ny[i]**2)+.25*ease((normal-.13)*3)
      const value=surface*trans+(light*(.37+.63*trans)+sparkle[i])*(1-fade)
      buf[i]=Math.round(255*clamp(value))
    }
    return buf
  }
}
