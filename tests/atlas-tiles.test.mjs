import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sites from '../src/atlas-places.json' with {type:'json'}
import {atlasPixels, atlasTiles} from '../src/atlas-tiles.ts'

const {w,h}=atlasPixels
const all=atlasTiles(0,0,w,h,w,h)

test('every tile is present and matches its position in the high-resolution panorama',()=>{
  assert.equal(new Set(all.map(t=>t.src)).size,48)
  let area=0
  for(const t of all){
    const img=readFileSync(new URL('../public'+t.src,import.meta.url))
    assert.equal(img.toString('ascii',8,16),'WEBPVP8 ')
    assert.equal(img.readUInt16LE(26)&0x3fff,t.w)
    assert.equal(img.readUInt16LE(28)&0x3fff,t.h)
    const right=t.x+t.w, bottom=t.y+t.h
    assert.ok(right<=w && bottom<=h)
    if(right<w) assert.ok(all.some(next=>next.x===right-2 && next.y===t.y))
    if(bottom<h) assert.ok(all.some(next=>next.y===bottom-2 && next.x===t.x))
    area+=(t.w-(right<w?2:0))*(t.h-(bottom<h?2:0))
  }
  assert.equal(area,w*h)
})

test('panning retains every visible slice, without loading the entire map',()=>{
  for(const [width,height] of [[390,844],[1440,900],[2560,1440]]) {
    for(const zoom of [.55,.813,1]) {
      for(const u of [0,.45,1]) for(const v of [0,.68,1]) {
        const x=u*(width-w*zoom), y=v*(height-h*zoom)
        const view=atlasTiles(x,y,w*zoom,h*zoom,width,height)
        assert.ok(view.length>0 && view.length<all.length)
        for(const t of all) {
          if(x+t.x*zoom<width && y+t.y*zoom<height && x+(t.x+t.w)*zoom>0 && y+(t.y+t.h)*zoom>0)
            assert.ok(view.includes(t),t.src)
        }
      }
    }
  }
})

// Rectangles measured on the v3 painting, independent of the viewport coordinates.
test('settlement pins land on the painted gates or bridge, not the surrounding hills',()=>{
  for(const [name,x1,y1,x2,y2] of [
    ['百毒城',2235,3815,2267,3853],
    ['天启城',3718,2233,3758,2268],
    ['洛水城',3605,2705,3750,2756],
    ['张家城',2726,3087,2768,3145],
    ['墨家机关城',2448,2340,2496,2420],
    ['冽风关',2241,761,2284,801],
  ]){
    const [,,,x,y]=sites.find(site=>site[2]===name)
    assert.ok(x*w/1672>=x1 && x*w/1672<=x2 && y*h/941>=y1 && y*h/941<=y2,name)
  }
})
