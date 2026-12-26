// Full-size panorama. Each slice carries two extra pixels at the bottom and
// right so subpixel zoom never exposes a hairline of the lower-resolution image.
export const atlasPixels = { w: 7432, h: 4181 }
const cols=8, rows=6, stepX=928, stepY=696
const tiles = Array.from({length:cols*rows},(_,i)=>{
  const col=i%cols, row=Math.floor(i/cols)
  const x=col*stepX, y=row*stepY
  // Only the two cloud tiles changed. Keep the other 46 cached for this session.
  const revision=col===4 && (row===1 || row===2) ? '?v=4' : ''
  return {
    src:`/ornaments/atlas-v3/${row}-${col}.webp${revision}`,
    x,y,w:col===cols-1?atlasPixels.w-x:stepX+2,h:row===rows-1?atlasPixels.h-y:stepY+2,
  }
})

// Accept screen-space values. Only the viewport and a narrow pan buffer need decoding.
export function atlasTiles(left:number,top:number,width:number,height:number,vw:number,vh:number,spirit=false) {
  const sx=width/atlasPixels.w, sy=height/atlasPixels.h
  const margin=80
  const visible=tiles.filter(t=>
    left+t.x*sx < vw+margin && left+(t.x+t.w)*sx > -margin &&
    top+t.y*sy < vh+margin && top+(t.y+t.h)*sy > -margin)
  return spirit ? visible.map(t=>({...t,src:t.src.replace('/atlas-v3/','/atlas-spirit/tiles/').split('?')[0]})) : visible
}
