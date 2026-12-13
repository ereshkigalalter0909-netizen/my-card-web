import { impacts, satellites } from './ink-drops.mjs'
// Generate the ink matte locally. Node 24 + FFmpeg, no external footage.
// FFMPEG=/path/to/ffmpeg node scripts/render-ink.mjs
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { inkAudio } from './ink-audio.mjs'

const width = Number(process.argv[2] ?? 1600), height = width * 9 / 16
const fps = 30
const output = process.argv[3] ?? 'public/entry/paper.mp4'
const video = spawn(process.env.FFMPEG || 'ffmpeg', [
  '-loglevel','error','-y','-f','rawvideo','-pix_fmt','gray','-s',width+'x'+height,
  '-r',String(fps),'-i','-','-f','wav','-i','pipe:3','-c:a','aac','-b:a','160k',
  '-c:v','libx264','-preset','fast','-crf','17',
  '-pix_fmt','yuv420p','-movflags','+faststart',output,
], { stdio: ['pipe', 'inherit', 'inherit', 'pipe'] })
video.stdio[3].end(inkAudio())
let seed = 3340
const rnd = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
const grid = Float32Array.from({length: 65536}, () => rnd()*2-1)
const mix = (a,b,k) => a+(b-a)*k
const smooth = x => x*x*(3-2*x)
const clamp = x => Math.max(0, Math.min(1,x))
const ramp = (x,a,b) => smooth(clamp((x-a)/(b-a)))
function noise(x,y) {
  const X = Math.floor(x), Y = Math.floor(y), a = smooth(x-X), b = smooth(y-Y)
  const j = (X+Y*256) & 65535
  return mix(mix(grid[j],grid[(j+1)&65535],a),mix(grid[(j+256)&65535],grid[(j+257)&65535],a),b)
}
function fbm(x,y) {
  return noise(x,y)+.51*noise(x*2.1,y*2.1)+.26*noise(x*4.4,y*4.4)+
    .14*noise(x*9,y*9)+.072*noise(x*19,y*19)+.042*noise(x*38,y*38)
}
const size = width*height
const field = () => new Float32Array(size)
const warp=field(), fibre=field(), ink=field()
for(let i=0;i<size;i++) {
  const x=i%width/height, y=Math.floor(i/width)/height
  const u=x*5, v=y*5, dx=fbm(u+34,v), dy=fbm(u,v+45)
  warp[i]=fbm(u*3+dx,v*3+dy)
  fibre[i]=fbm(85*x,85*y)
}
const drops=[]
// Direction, aspect, branching, fibre roughness and dilution. Each impact
// has a fixed grain direction so growth never drags a tail across the sheet.
const profiles=[
  [-.57,1.14,.42,1.08,.86],
  [.42,1.37,.22,.62,1.16],
  [.34,1.06,.09,1.28,.69],
  [.26,1.33,.47,.88,1.12],
  [-.31,1.09,.27,1.36,.82],
  [1.12,1.45,.26,.74,1.26],
  [.68,1.21,.39,1.10,.78],
]
function drop(x,y,start,radius,strength=1) {
  const [angle,aspect,fork,grain,wash]=radius>.09 ? profiles[drops.length%profiles.length]
    : [rnd()*Math.PI,1+rnd()**2*.52,rnd()*.24,.6+rnd(),.52+rnd()*.65]
  drops.push({x:x*width,y:y*height,start,radius:radius*height,strength,phase:rnd()*198,
    c:Math.cos(angle),s:Math.sin(angle),aspect,fork,grain,wash})
}
// Each impact has an opaque core, an irregular capillary fringe and a dilute wash.
// Leave breathing room around the first splashes, then join them with a
// broad central wash. Keep the water variant's timing and radii independent.
const paperRadii=[.286,.155,.222,.425,.19,.31,.255,.21,.312,.178,.245]
for(const [i,[x,y,start,radius]] of impacts.entries()) drop(x,y,start,paperRadii[i] ?? radius)
for(const [x,y,r] of satellites) {
  drop(x,y,.45+rnd()*.98,r,.69+.28*noise(x*39,y*54))
}
for(let i=0;i<90;i++) {
  const x=rnd(),y=rnd(),spawn=(i%3===0?.31:.65)+rnd()*1.69
  drop(x,y,spawn,.002+.014*Math.pow(rnd(),3),.42+rnd()*.58)
}
// Satellites land in loose groups rather than an evenly scattered spray.
for(const [x,y,r] of satellites) {
  const start=.35+rnd()*1.34
  for(let j=0;j<8;j++) {
    const angle=rnd()*Math.PI*2, reach=r*(.85+rnd()*1.6)
    drop(x+Math.cos(angle)*reach*height/width,y+Math.sin(angle)*reach,
      start+rnd()*.1,.0016+.008*rnd()**2,.38+rnd()*.61)
  }
}
function deposit(d,t) {
  const age=t-d.start, R=d.radius
  if(age<=0) return
  const large=R>.09*height
  // The paper holds pigment at the impact point. A wet halo expands faster
  // than the core, then slows as the fibres saturate.
  if(!large && age>2) return
  const growth=large ? .48*(1-Math.exp(-age*8))+.45*Math.sqrt(age)
    : .69*(1-Math.exp(-age*23))+.38*Math.sqrt(1-Math.exp(-age*2.4))
  const soak=1-Math.exp(-age*3.6)
  const r=R*growth, m=large ? 2.6 : 2.05
  const rx=r*m*Math.hypot(d.c*d.aspect,d.s/d.aspect)
  const ry=r*m*Math.hypot(d.s*d.aspect,d.c/d.aspect)
  const x0=Math.max(0,Math.floor(d.x-rx)), x1=Math.min(width,Math.ceil(d.x+rx))
  const y0=Math.max(0,Math.floor(d.y-ry)), y1=Math.min(height,Math.ceil(d.y+ry))
  const alpha=d.strength*ramp(age,0,.135)
  const phase=d.phase
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++) {
    const i=y*width+x
    if(ink[i]>.998) continue
    const px=x-d.x,py=y-d.y
    const dx=(px*d.c+py*d.s)/d.aspect, dy=(py*d.c-px*d.s)*d.aspect
    const dist=Math.sqrt(dx*dx+dy*dy)
    if(dist>r*m) continue
    if(!large) {
      const grain=(.085*fibre[i]+.065*warp[i])*d.grain
      const shape=dist/r-grain-d.fork*noise(dx/R*3+phase,dy/R*3)
      const body=1-ramp(shape,.46,1.04)
      const halo=d.wash*(.35+.12*fibre[i])*(1-ramp(shape,.71,1.03+.56*soak))
      const edge=.065*soak*ramp(shape,.85,1.08)*(1-ramp(shape,1.08,1.23))
      ink[i]=Math.max(ink[i],alpha*(body+(1-body)*(halo+edge)))
      continue
    }
    if(dist===0) {ink[i]=Math.max(ink[i],alpha);continue}
    const bend=.18*warp[i]+.03*fibre[i]+.1*noise(dx/height*9,dy/height*9)
    const a=(dx-bend*dy)/dist,b=(dy+bend*dx)/dist
    const rays=noise(a*16+phase,b*16)+.48*noise(a*52,b*52+phase)+.21*noise(a*125+phase,b*125)
    const flare=noise(a*6+phase,b*6)
    const rough=(warp[i]*.16+fibre[i]*.056)*d.grain
    // Broad split lobes and narrow channels develop as the paper saturates.
    const branch=d.fork*soak*(noise(a*2.1+phase,b*2.1)+.44*a+.28*flare)
    const reach=dist/r-branch*ramp(dist/R,.04,.47)
    const shape=reach-.135*flare-.066*rays-rough
    const core=1-ramp(shape,.64,.99)
    const flow=reach-rough-.13*flare+.065*rays-.115*warp[i]-.04*fibre[i]
    const plume=d.wash*(1-ramp(flow,.75,1.28+.4*soak))*(.41+.08*rays+.17*warp[i])
    const rim=.10*soak*ramp(flow,1.03,1.23)*(1-ramp(flow,1.23,1.39))
    const density=alpha*(core+(1-core)*(plume+rim))
    ink[i]=Math.max(ink[i],density)
  }
}
for(let frame=0;frame<5*fps+33;frame++){
  const reveal=frame>=5*fps
  if(frame===5*fps) {
    ink.fill(0)
    drops.length=0
    drop(.44,.395,-.012,.54)
    drop(.62,.63,.12,.50)
    drop(.15,.75,.17,.48)
    drop(.87,.24,.2,.56)
    drop(.08,.025,.31,.42)
    drop(.85,.986,.37,.43)
    for(let i=0;i<80;i++)drop(rnd(),rnd(),rnd()*.51,.004+.04*rnd())
  }
  const t=reveal ? frame/fps-5 : frame/fps
  for(const d of drops)deposit(d,t)
  const buf=Buffer.allocUnsafe(size)
  for(let i=0;i<size;i++){
    const fade=reveal ? ramp(t+warp[i]*.055,.43,.969) : ramp(t+warp[i]*.17,2.92,4.43)
    const dark=clamp(ink[i]*(1+.006*fibre[i]))
    const value=Math.round(255*(1-dark)*(1-fade))
    buf[i]=reveal ? 255-value : value
  }
  if(!video.stdin.write(buf))await once(video.stdin,'drain')
}
video.stdin.end()
const [code]=await once(video,'exit')
if(code)throw new Error('FFmpeg error '+code)
