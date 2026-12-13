// Generate the ink matte locally. Node 24 + FFmpeg, no external footage.
// FFMPEG=/path/to/ffmpeg node scripts/render-ink.mjs
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { inkAudio } from './ink-audio.mjs'

const width = Number(process.argv[2] ?? 1600), height = width * 9 / 16
const fps = 30
const output = process.argv[3] ?? 'public/entry/ink.mp4'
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
const vx=field(), vy=field(), warp=field(), fibre=field()
let ink=field(), next=field()
for(let i=0;i<size;i++) {
  const x=i%width/height, y=Math.floor(i/width)/height
  const u=x*5, v=y*5, dx=fbm(u+34,v), dy=fbm(u,v+45)
  warp[i]=fbm(u*3+dx,v*3+dy)
  fibre[i]=fbm(85*x,85*y)
  // Slowly re-circulating water pulls fine fingers out from the dense cores.
  vx[i]=height/fps*(.144*dy+.018*warp[i])
  vy[i]=height/fps*(.026-.134*dx)
}
const drops=[]
function drop(x,y,start,radius,strength=1) {
  drops.push({x:x*width,y:y*height,start,radius:radius*height,strength,phase:rnd()*198})
}
// Each impact has an opaque core, an irregular capillary fringe and a dilute wash.
drop(.61,-.046,-.06,.284)
drop(.464,.245,.38,.33)
drop(.316,.446,1.06,.246)
drop(.854,.08,1.51,.281)
drop(.131,.787,1.79,.228)
drop(.598,.477,2.17,.395)
drop(.682,.651,2.48,.227)
drop(.388,.842,2.95,.30)
drop(.673,.97,3.17,.226)
drop(.04,.616,3.28,.261)
drop(.17,.14,3.51,.19)
for(const [x,y,r] of [[.268,.128,.037],[.737,.125,.047],[.397,.58,.046],[.668,.54,.043],
  [.815,.54,.058],[.68,.63,.025],[.89,.77,.036],[.243,.93,.028],[.362,.91,.044]]) {
  drop(x,y,.45+rnd()*.98,r,.94)
}
for(let i=0;i<230;i++) {
  const x=rnd(),y=rnd(),spawn=(i%3===0?.31:.65)+rnd()*1.69
  drop(x,y,spawn,.002+.018*Math.pow(rnd(),3),.32+rnd()*.94)
}
function deposit(d,t) {
  const age=t-d.start, R=d.radius
  if(age<=0) return
  const large=R>.09*height
  const growth=large ? .48*(1-Math.exp(-age*8))+.45*Math.sqrt(age) : 1-Math.exp(-age*10)
  const r=R*growth, m=large ? 2.1 : 1.9
  const x0=Math.max(0,Math.floor(d.x-r*m)), x1=Math.min(width,Math.ceil(d.x+r*m))
  const y0=Math.max(0,Math.floor(d.y-r*m)), y1=Math.min(height,Math.ceil(d.y+r*m))
  const alpha=d.strength*ramp(age,0,.135)
  const phase=d.phase
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++) {
    const i=y*width+x
    if(ink[i]>.998) continue
    const dx=x-d.x,dy=y-d.y, dist=Math.sqrt(dx*dx+dy*dy)
    if(dist>r*m || dist===0) continue
    const bend=.18*warp[i]+.03*fibre[i]+.1*noise(dx/height*9,dy/height*9)
    const a=(dx-bend*dy)/dist,b=(dy+bend*dx)/dist
    const rays=noise(a*16+phase,b*16)+.48*noise(a*52,b*52+phase)+.21*noise(a*125+phase,b*125)
    const flare=noise(a*6+phase,b*6+age*.26)
    const rough=warp[i]*.16+fibre[i]*.056
    const shape=dist/r-.135*flare-.066*rays-rough
    const core=1-ramp(shape,.67,.99)
    const flow=dist/r-rough-.13*flare+.065*rays-.115*warp[i]-.04*fibre[i]
    const plume=(1-ramp(flow,.75,1.68))*(.41+.08*rays+.17*warp[i])
    const rim=.16*ramp(flow,1.05,1.32)*(1-ramp(flow,1.32,1.41))
    const density=alpha*(core+(1-core)*(plume+rim))
    ink[i]=Math.max(ink[i],density)
  }
}
// Advection is semi-Lagrangian. Stretch the wash away from the point of impact,
// then let ambient currents lift and fold it as subsequent drops land.
function advect(t) {
  const push=drops.filter(d=>d.radius>.09*height && d.start<t && t-d.start<1.25)
  for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i++) {
    if(ink[i]>=.999) {next[i]=1;continue}
    let u=x-vx[i],v=y-vy[i]
    for(const d of push) {
      const dx=x-d.x,dy=y-d.y,k=(dx*dx+dy*dy)/(d.radius*d.radius)
      const speed=.016*(1-(t-d.start)/1.25)/(1+.63*k*k)
      u-=dx*speed
      v-=dy*speed
    }
    u=Math.max(0,Math.min(width-1.001,u))
    v=Math.max(0,Math.min(height-1.001,v))
    const j=(v|0)*width+(u|0), f=u-(u|0)
    const carried=mix(mix(ink[j],ink[j+1],f),mix(ink[j+width],ink[j+width+1],f),v-(v|0))
    next[i]=mix(ink[i],carried,.76-.63*ink[i]) * (1-.032*carried)
  }
  const prev=ink;ink=next;next=prev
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
  advect(t)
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
