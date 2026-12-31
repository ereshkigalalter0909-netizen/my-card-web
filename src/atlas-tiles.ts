import { mapRealm, type AtlasLayer, type AtlasRealm } from './atlas.ts'

// Full-size panorama. Each slice carries two extra pixels at the bottom and
// right so subpixel zoom never exposes a hairline of the lower-resolution image.
export const atlasPixels = { w: 7432, h: 4181 }
export const spiritPixels = { w: 8448, h: 4752 }

function slices(pixels:typeof atlasPixels,cols:number,rows:number,stepX:number,stepY:number,realm:AtlasRealm) {
  return Array.from({length:cols*rows},(_,i)=>{
    const col=i%cols, row=Math.floor(i/cols)
    const x=col*stepX, y=row*stepY
    // Only the two cloud tiles changed. Keep the other 46 cached for this session.
    const revision=col===4 && (row===1 || row===2) ? '?v=4' : ''
    return {
      src:realm==='仙界' ? `/ornaments/atlas-immortal/tiles/${row}-${col}.webp?v=2` :
        realm==='魔界' ? `/ornaments/atlas-demon/tiles/${row}-${col}.webp` :
        realm==='灵界' ? `/ornaments/atlas-spirit/tiles/${row}-${col}.webp?v=2` : `/ornaments/atlas-v3/${row}-${col}.webp${revision}`,
      x,y,w:col===cols-1?pixels.w-x:stepX+2,h:row===rows-1?pixels.h-y:stepY+2,
    }
  })
}
const mortalTiles=slices(atlasPixels,8,6,928,696,'凡界')
const spiritTiles=slices(spiritPixels,16,10,528,475,'灵界')
const demonTiles=slices(spiritPixels,16,10,528,475,'魔界')
const immortalTiles=slices(spiritPixels,16,10,528,475,'仙界')
const sheets={凡界:mortalTiles,灵界:spiritTiles,魔界:demonTiles,仙界:immortalTiles}
export const sheetPixels={凡界:atlasPixels,灵界:spiritPixels,魔界:spiritPixels,仙界:spiritPixels}

// Accept screen-space values. Only the viewport and a narrow pan buffer need decoding.
export function atlasTiles(left:number,top:number,width:number,height:number,vw:number,vh:number,selector:AtlasLayer | boolean=false) {
  const realm=mapRealm(selector)
  const pixels=sheetPixels[realm]
  const tiles=sheets[realm]
  const sx=width/pixels.w, sy=height/pixels.h
  const margin=80
  return tiles.filter(t=>
    left+t.x*sx < vw+margin && left+(t.x+t.w)*sx > -margin &&
    top+t.y*sy < vh+margin && top+(t.y+t.h)*sy > -margin)
}
