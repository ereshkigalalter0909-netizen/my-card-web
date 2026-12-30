import { randomUUID } from 'node:crypto'
import middleware from '../middleware.ts'
import { signSession } from '../server/cloud-session.ts'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import sites from '../src/atlas-places.json' with {type:'json'}
import {atlasPixels, atlasTiles, spiritPixels} from '../src/atlas-tiles.ts'

const {w,h}=atlasPixels
const all=atlasTiles(0,0,w,h,w,h)
const immortalTiles=atlasTiles(0,0,spiritPixels.w,spiritPixels.h,spiritPixels.w,spiritPixels.h,'仙界')
const demonTiles=atlasTiles(0,0,spiritPixels.w,spiritPixels.h,spiritPixels.w,spiritPixels.h,'魔界')
const spiritTiles=atlasTiles(0,0,spiritPixels.w,spiritPixels.h,spiritPixels.w,spiritPixels.h,true)
const panoramas=[['凡界',all,atlasPixels,48],['灵界',spiritTiles,spiritPixels,160],['魔界',demonTiles,spiritPixels,160],['仙界',immortalTiles,spiritPixels,160]]

test('the repainted cloud area cannot reuse the old immutable tiles',()=>{
  const clouds=all.filter(t=>t.x<=4414 && t.x+t.w>4012 && t.y<=1520 && t.y+t.h>1347)
  assert.equal(clouds.length,2)
  for(const {src} of clouds) assert.ok(!/^\/ornaments\/atlas-v3\/\d-\d\.webp$/.test(src),src)
})

for (const [realm,tiles,{w,h},count] of panoramas) test(realm+' every tile is present and matches its position in the high-resolution panorama',()=>{
  assert.equal(new Set(tiles.map(t=>t.src)).size,count)
  let area=0
  for(const t of tiles){
    const img=readFileSync(new URL('../public'+t.src,import.meta.url))
    assert.equal(img.toString('ascii',8,16),'WEBPVP8 ')
    assert.equal(img.readUInt16LE(26)&0x3fff,t.w)
    assert.equal(img.readUInt16LE(28)&0x3fff,t.h)
    const right=t.x+t.w, bottom=t.y+t.h
    assert.ok(right<=w && bottom<=h)
    if(right<w) assert.ok(tiles.some(next=>next.x===right-2 && next.y===t.y))
    if(bottom<h) assert.ok(tiles.some(next=>next.y===bottom-2 && next.x===t.x))
    area+=(t.w-(right<w?2:0))*(t.h-(bottom<h?2:0))
  }
  assert.equal(area,w*h)
})

for (const [realm,tiles,{w,h}] of panoramas) test(realm+' panning retains every visible slice, without loading the entire map',()=>{
  for(const [width,height] of [[390,844],[1440,900],[2560,1440]]) {
    for(const zoom of [.55,.813,1]) {
      for(const u of [0,.45,1]) for(const v of [0,.68,1]) {
        const x=u*(width-w*zoom), y=v*(height-h*zoom)
        const view=atlasTiles(x,y,w*zoom,h*zoom,width,height,realm)
        assert.ok(view.length>0 && view.length<tiles.length)
        for(const t of tiles) {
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

test('map tiles remain private and expire with the player session',t=>{
  const key=randomUUID()
  const before=process.env.DISCORD_CLIENT_SECRET
  t.after(()=>{
    if(before===undefined) delete process.env.DISCORD_CLIENT_SECRET
    else process.env.DISCORD_CLIENT_SECRET=before
  })
  process.env.DISCORD_CLIENT_SECRET=key
  const request=(path,expires)=>{
    const token=signSession({name:'local test',expires},key)
    return middleware(new Request('https://example.org'+path,{
      headers:expires ? {cookie:'__Host-zt_session='+token} : {},
    }))
  }
  const expires=Date.now()+60000
  for(const {src} of [...all,...spiritTiles,...demonTiles,...immortalTiles]){
    const guest=request(src)
    assert.equal(guest.status,401)
    assert.equal(guest.headers.get('cache-control'),'private, no-store')
    assert.equal(request(src,Date.now()-1).status,401)
    const player=request(src,expires)
    assert.equal(player.status,200)
    assert.equal(player.headers.get('vary'),'Cookie')
    const ttl=player.headers.get('cache-control').match(/^private, max-age=(\d+), immutable$/)
    assert.ok(ttl && Number(ttl[1])>0 && Number(ttl[1])<=60)
  }
  for(const src of ['/ornaments/atlas-detail.webp','/ornaments/atlas-spirit/detail.webp','/ornaments/atlas-demon/detail.webp','/ornaments/atlas-immortal/detail.webp'])
    assert.equal(request(src,expires).headers.get('cache-control'),'private, no-cache')
})
