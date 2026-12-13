import { pool } from './water-field.mjs'
// Generate the ink matte locally. Node 24 + FFmpeg, no external footage.
// FFMPEG=/path/to/ffmpeg node scripts/render-water.mjs
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { inkAudio } from './ink-audio.mjs'

const width = Number(process.argv[2] ?? 1600), height = width * 9 / 16
const fps = 30
const output = process.argv[3] ?? 'public/entry/water.mp4'
const video = spawn(process.env.FFMPEG || 'ffmpeg', [
  '-loglevel','error','-y','-f','rawvideo','-pix_fmt','gray','-s',width+'x'+height,
  '-r',String(fps),'-i','-','-f','wav','-i','pipe:3','-c:a','aac','-b:a','160k',
  '-c:v','libx264','-preset','fast','-crf','20',
  '-pix_fmt','yuv420p','-movflags','+faststart',output,
], { stdio: ['pipe', 'inherit', 'inherit', 'pipe'] })
video.stdio[3].end(inkAudio())
let seed = 3340
const rnd = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
const grid = Float32Array.from({length: 65536}, () => rnd()*2-1)
const mix = (a,b,k) => a+(b-a)*k
const smooth = x => x*x*(3-2*x)
function noise(x,y) {
  const X = Math.floor(x), Y = Math.floor(y), a = smooth(x-X), b = smooth(y-Y)
  const j = (X+Y*256) & 65535
  return mix(mix(grid[j],grid[(j+1)&65535],a),mix(grid[(j+256)&65535],grid[(j+257)&65535],a),b)
}
function fbm(x,y) {
  return noise(x,y)+.51*noise(x*2.1,y*2.1)+.26*noise(x*4.4,y*4.4)+
    .14*noise(x*9,y*9)+.072*noise(x*19,y*19)+.042*noise(x*38,y*38)
}
const render=pool(width,height,noise,fbm)
for(let frame=0;frame<5*fps+33;frame++){
  const reveal=frame>=5*fps
  const buf=render(frame/fps-(reveal?5:0),reveal)
  if(!video.stdin.write(buf))await once(video.stdin,'drain')
}
video.stdin.end()
const [code]=await once(video,'exit')
if(code)throw new Error('FFmpeg error '+code)