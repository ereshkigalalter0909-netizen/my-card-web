// node scripts/render-reference.mjs <original 2400x1080 recording>
import { spawn, spawnSync } from 'node:child_process'
import { once } from 'node:events'
import { inkAudio } from './ink-audio.mjs'

const ff = process.env.FFMPEG || 'ffmpeg'
const w = 1600, h = 900, size = w*h, fps = 30
const source = spawnSync(ff, [
  '-loglevel','error','-i',process.argv[2],'-an','-vf',
  'fps=30,crop=1920:1080:240:0,scale=1600:900,format=gray',
  '-frames:v','240','-f','rawvideo','-'
], { maxBuffer: size*241 })
if (source.status || source.stdout?.length !== size*240)
  throw new Error(source.error || String(source.stderr) || 'Expected eight seconds of footage')

const video = spawn(ff, [
  '-loglevel','error','-y','-f','rawvideo','-pix_fmt','gray','-s','1600x900',
  '-r','30','-i','-','-f','wav','-i','pipe:3','-c:a','aac','-b:a','160k',
  '-c:v','libx264','-preset','fast','-crf','16','-force_key_frames','3,3.2',
  '-pix_fmt','yuv420p','-movflags','+faststart','public/entry/paper.mp4'
], { stdio: ['pipe','inherit','inherit','pipe'] })
video.stdio[3].end(inkAudio(3.2, .8))
function ease(x) {
  x = Math.max(0, Math.min(1,x))
  return x*x*(3-2*x)
}
function draw(frame, reveal) {
  const t = frame/fps
  const src = source.stdout.subarray(frame*size,(frame+1)*size)
  // Keep both overlays outside the frame until each has completely disappeared.
  const top = .165*(1-ease((t-2.85)/2))
  const scale = 1-top-.17*(1-ease((t-1.85)/3))
  const left = (1-scale)*w*.5
  const out = Buffer.allocUnsafe(size)
  const close = ease((t-5.8)/2.2)
  for (let y=0; y<h; y++) {
    const sy = y*scale+top*h
    const iy = Math.floor(sy), dy = sy-iy
    const row = iy*w, next = Math.min(iy+1,h-1)*w
    // Restore paper white beneath the fading edge shadows of the player.
    const shadow = Math.max(0,(.32-sy/h)*1.85,(sy/h-.66)*2.15)
    const gain = 1/(255*(1-shadow*(1-ease((t-1.32)/.36))))
    for (let x=0; x<w; x++) {
      const sx = left+x*scale, ix = Math.floor(sx), dx = sx-ix
      const right = Math.min(ix+1,w-1)
      const a = src[row+ix]*(1-dx)+src[row+right]*dx
      const b = src[next+ix]*(1-dx)+src[next+right]*dx
      let white = Math.min(1,(a+(b-a)*dy)*gain)
      // Close the pale pockets along the existing density contours first.
      white *= 1-ease((close-.44*white-.09*x/w-.09*y/h)/.37)
      out[y*w+x] = Math.round(255*(white+(1-white)*reveal))
    }
  }
  return out
}
const spread = 3*fps, reveal = spread+6, clearFrames = 24
for (let n=0; n<reveal+clearFrames; n++) {
  const open = ease((n-reveal)/(clearFrames-1))
  const buf = n<spread ? draw(Math.round(239*n/(spread-1)),0) : n<reveal ? Buffer.alloc(size)
    : draw(Math.round(239*(1-open)),ease((open-.28)/.72))
  if (!video.stdin.write(buf)) await once(video.stdin,'drain')
}
video.stdin.end()
const [code] = await once(video,'exit')
if (code) throw new Error('FFmpeg error '+code)
