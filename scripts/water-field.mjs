// Normal field of a shallow pool, sampled in units of frame height.
// Pigment moves below the surface. The reflected sky follows the surface normal.
export function pool(width, height, noise, fbm) {
  const clamp = x => Math.min(1,Math.max(0,x))
  const ease = t => (t=clamp(t), t*t*(3-2*t))
  const size = width*height
  const field = () => new Float32Array(size)
  const dx=field(), dy=field(), mist=field(), veil=field(), depth=field()
  const slopeX=field(), slopeY=field()
  const drops = [
    [.50,.43,.07,.36,1], [.32,.56,.83,.28,.54], [.69,.32,1.16,.32,.56],
    [.57,.81,1.67,.38,.36], [.20,.15,2.02,.39,.35], [.86,.72,2.23,.44,.32],
    [.07,.82,2.55,.44,.24], [.64,-.08,2.7,.52,.2],
  ]
  // Curl the coordinates of the ink through a sequence of counter-rotating eddies.
  for(let i=0;i<size;i++){
    const x=(i%width)/height, y=Math.floor(i/width)/height
    let u=x,v=y
    for(const scale of [4,8,16,32,64,128]){
      const a=noise(u*scale,v*scale+12), b=noise(u*scale+5,v*scale)
      const amount=.40/scale
      u+=b*amount
      v-=a*amount
    }
    dx[i]=u-x
    dy[i]=v-y
    mist[i]=fbm(11*u,11*v)
    veil[i]=fbm(34*u+42,34*v)
  }
  const waves=Array.from({length:16},(_,j)=>{
    const angle=.37+j*2.4, k=14*Math.pow(1.25,j)
    const row=new Float32Array(height)
    const sin=new Float32Array(width), cos=new Float32Array(width)
    for(let x=0;x<width;x++){
      const column=x*k*Math.cos(angle)/height
      sin[x]=Math.sin(column)
      cos[x]=Math.cos(column)
    }
    for(let y=0;y<height;y++)row[y]=y*k*Math.sin(angle)*1.4/height
    return {row,sin,cos,omega:.49*Math.sqrt(k),sx:.052*Math.cos(angle)*(.88**j),sy:.095*Math.sin(angle)*(.9**j)}
  })
  function impact(t,[cx,cy,start,radius,weight],reveal){
    const age=t-start
    if(age<=0)return
    const radiusNow=radius*(.17*(1-Math.exp(-age*10))+.63*Math.sqrt(age))
    const band=.011+.009*age
    const front=.58*age**.83
    const amplitude=weight*.86*Math.exp(-age*1.6)*ease(age/.052)
    const reach=Math.max(radiusNow*2,age<2 ? front+band*4 : 0)
    const x0=Math.max(0,Math.floor(cx*width-reach*height))
    const x1=Math.min(width,Math.ceil(cx*width+reach*height))
    const y0=Math.max(0,Math.floor((cy-reach)*height))
    const y1=Math.min(height,Math.ceil((cy+reach)*height))
    const mix=.92*ease(age/1.65)+.22
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const i=y*width+x, u=(x-cx*width)/height, v=y/height-cy
      const r=Math.sqrt(u*u+v*v)+.00001
      if(age<2 && r<front+band*4 && r>front-band*14){
        const phase=(r-front+.003*mist[i])/band
        const ring=amplitude*Math.cos(phase*2.8+.075*phase*phase)*Math.exp(-phase*phase*(phase>0?.45:.036))
        slopeX[i]+=ring*u/r
        slopeY[i]+=ring*v/r
      }
      if(r>radiusNow*1.95 || depth[i]>8)continue
      const a=u+dx[i]*mix, b=v+dy[i]*mix
      const d=Math.sqrt(a*a+b*b)/radiusNow
      const edge=d+.23*mist[i]+.058*veil[i]
      const core=ease((1.03-edge)/.46)
      const curl=ease((1.54-edge)/.68)*(.56+.32*mist[i]+.18*veil[i])
      const fold=1/(1+690*(edge-1.02)**2)
      const dye=4.4*core+Math.max(0,curl)*.84+fold*.67
      depth[i]+=dye*ease(age/.103)*(reveal?2:1)
    }
  }
  return (time,reveal)=>{
    const t=reveal?time*4.8:time
    depth.fill(0)
    slopeX.fill(0)
    slopeY.fill(0)
    for(const w of waves){
      for(let y=0,i=0;y<height;y++){
        const phase=w.row[y]-w.omega*time
        const a=Math.sin(phase),b=Math.cos(phase)
        for(let x=0;x<width;x++,i++){
          const s=a*w.cos[x]+b*w.sin[x]
          slopeX[i]+=s*w.sx
          slopeY[i]+=s*w.sy
        }
      }
    }
    for(const d of drops)impact(t,d,reveal)
    const buf=Buffer.allocUnsafe(size)
    for(let i=0;i<size;i++){
      const x=(i%width)/width,y=Math.floor(i/width)/height
      const nx=slopeX[i],ny=slopeY[i]
      const sky=.46+.45*ease(.91-y*.82+.45*x+ny*.95+nx*.36)
      const glint=1/(1+280*((nx+.23*(x-.59))**2+(ny-.19-.16*y)**2))
      const light=.12*glint+.095*ease((ny-.11)*3.6)
      const fade=ease((t+.14*mist[i]-3.16)/1.32)
      const trans=Math.exp(-depth[i])
      const water=clamp(sky*trans+light*(.12+.88*trans))*(1-fade)
      buf[i]=Math.round(255*(reveal?1-trans*(1-fade):water))
    }
    return buf
  }
}
