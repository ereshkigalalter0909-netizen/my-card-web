// Full-size panorama. Each slice carries two extra pixels at the bottom and
// right so subpixel zoom never exposes a hairline of the lower-resolution image.
export const atlasPixels = { w: 7432, h: 4181 }
export const spiritPixels = { w: 8448, h: 4752 }

function slices(pixels:typeof atlasPixels,cols:number,rows:number,stepX:number,stepY:number,spirit=false) {
  return Array.from({length:cols*rows},(_,i)=>{
    const col=i%cols, row=Math.floor(i/cols)
    const x=col*stepX, y=row*stepY
    // Only the two cloud tiles changed. Keep the other 46 cached for this session.
    const revision=col===4 && (row===1 || row===2) ? '?v=4' : ''
    return {
      src:spirit ? `/ornaments/atlas-spirit/tiles/${row}-${col}.webp?v=2` : `/ornaments/atlas-v3/${row}-${col}.webp${revision}`,
      x,y,w:col===cols-1?pixels.w-x:stepX+2,h:row===rows-1?pixels.h-y:stepY+2,
    }
  })
}
const mortalTiles=slices(atlasPixels,8,6,928,696)
const spiritTiles=slices(spiritPixels,16,10,528,475,true)

// Accept screen-space values. Only the viewport and a narrow pan buffer need decoding.
export function atlasTiles(left:number,top:number,width:number,height:number,vw:number,vh:number,spirit=false) {
  const pixels=spirit ? spiritPixels : atlasPixels
  const tiles=spirit ? spiritTiles : mortalTiles
  const sx=width/pixels.w, sy=height/pixels.h
  const margin=80
  return tiles.filter(t=>
    left+t.x*sx < vw+margin && left+(t.x+t.w)*sx > -margin &&
    top+t.y*sy < vh+margin && top+(t.y+t.h)*sy > -margin)
}
