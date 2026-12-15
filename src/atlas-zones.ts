import type { Place } from './atlas'

// Traced against the overview plate at 1366 × 770, with its top at y=40.
// Adjacent regions share the same ridge or coast in reverse order.
const edge = (points:string) => points.split(' ')
const back = (points:string[]) => [...points].reverse()
const north = edge('292,174 313,161 360,157 396,128 431,122 481,138 532,117 560,114 591,126 624,110 677,121 710,109 739,82 774,118 806,96 838,118 879,127 924,115 962,139 1008,125 1054,133 1090,121 1128,128')
const snow = edge('292,174 324,181 355,178 388,194 416,191 450,207 483,198 504,218 520,219 549,243 578,239 603,254 629,259 668,268 703,284 732,278 767,258 810,267 831,238 875,250 917,241')
const divide = edge('917,241 941,227 915,220 959,202 1006,197 1026,182 1065,181 1091,150 1128,128')
const ridge = edge('504,218 490,243 461,260 474,289 513,303 480,323 507,335 465,350 408,344 365,353 313,365 349,379 337,393 398,390 448,401 425,422 388,438 355,474 314,490 327,501')
const east = edge('917,241 891,251 900,275 925,301 989,329 969,344 1028,371 1060,377 1030,399 1067,431 1001,470 953,482 901,510 856,530 812,537')
const south = edge('327,501 316,497 327,487 349,476 379,448 404,445 423,461 457,449 493,460 510,473 546,468 556,459 590,470 619,484 652,475 692,472 739,469 781,453 805,465 829,461 849,446 862,454 848,477 809,506 812,537')
const desert = edge('327,501 270,524 236,526 205,549 184,571 177,597 141,611 134,639 117,658 95,674 102,700 138,718 163,732 183,749 212,765')
const jungle = edge('812,537 859,548 901,535 943,548 972,573 1022,582 1062,607 1081,620')
const west = edge('292,174 236,178 183,179 179,194 137,203 65,208 84,220 33,239 55,272 20,282 68,296 32,324 54,356 28,390 12,440 25,480 11,508 51,524 62,547 67,557 86,567 49,615 79,649 40,690 60,709 139,730 167,756 212,765')
const shore = edge('212,765 263,776 291,795 345,781 397,794 480,799 546,803 747,806 971,801 1126,804 1220,779 1252,749 1298,735 1334,699 1318,673 1273,682 1250,640 1204,661 1168,628 1103,636 1081,620')
const coast = edge('1128,128 1177,99 1234,113 1311,140 1330,168 1270,200 1248,236 1294,255 1216,289 1169,348 1219,393 1160,410 1176,444 1121,469 1169,493 1179,518 1141,546 1156,565 1084,582 1097,600 1081,620')
const islands = edge('195,161 156,168 96,154 42,131 102,96 180,93 243,86 300,116 273,148')
const japan = edge('1366,308 1310,320 1269,356 1230,414 1220,488 1173,599 1216,612 1270,590 1335,521 1366,464')
const maps:Record<string,string[]> = {
  北原:[...north,...back(divide),...back(snow)],
  西漠:[...snow.slice(0,7),...ridge,...desert,...back(west)],
  中州神陆:[...snow.slice(7),...east,...back(south),...back(ridge)],
  东荒妖域:[...divide,...coast,...back(jungle),...back(east)],
  南疆:[...south,...jungle,...back(shore),...back(desert)],
  灵域:islands,
  东瀛:japan,
  北海:['0,40','1366,40','1366,95',...back(north),islands[0],...back(islands.slice(3)), '0,110'],
  西海:['0,110',...back(islands.slice(0,4)),...west,'0,780'],
  南海:['0,780',...shore,'1366,717','1366,810','0,810'],
  东海:['1366,95',...coast,'1366,717',...back(japan)],
}
// Keep shared junctions fixed so adjacent curves coincide in either direction.
const junctions = new Set([
  ...[north,snow,divide,ridge,east,south,desert,jungle,west,shore,coast,japan,islands]
    .flatMap(line=>[line[0],line.at(-1)]),
  islands[3],'0,40','1366,40','1366,95','0,110','0,780','1366,717','1366,810','0,810',
])
function contour(points:string[]) {
  const line=points.filter((p,i)=>p!==points[(i+1)%points.length])
  return 'M'+line.map((p,i)=>{
    if(junctions.has(p)) return p
    const [x,y]=p.split(',').map(Number)
    const near=(step:number)=>{
      const [a,b]=line[(i+step+line.length)%line.length].split(',').map(Number)
      return (x*.66+a*.34).toFixed(1)+','+(y*.66+b*.34).toFixed(1)
    }
    return near(-1)+' Q'+p+' '+near(1)
  }).join(' L')+'Z'
}
export const domainPaths = Object.fromEntries(Object.entries(maps).map(([name,points])=>[name,contour(points)]))

// Width to the left/right and height above/below the pin, in detail-plate units.
// Gate pins lie below the rooftops, while mountains spread along their ridges.
type Reach = [number,number,number,number]
const landmarks:Record<string,Reach>={
  天启城:[102,100,68,22], 百毒城:[122,116,64,46], 洛水城:[110,118,49,38],
  凛极神垣:[102,85,56,24], 鎏沙梵天城:[94,81,54,33], 天澜城:[101,73,50,33],
  清和仙都:[88,90,55,31], 十万大山:[90,165,87,92], 万仞剑山:[65,63,38,150],
  青酆山:[78,65,25,86], 龙脊山脉:[101,86,53,42], 天河:[42,100,72,42],
  生命之森:[102,86,64,54], 墨家机关城:[86,91,88,27], 风雪神山:[84,99,32,68],
}
const sizes:Record<string,Reach>={M:[81,88,56,58],C:[61,60,42,29],P:[76,77,50,39],T:[53,56,41,30]}

export function localPath(place: Place, sites: Place[]) {
  const {x,y,name}=place
  const [l,r,t,b]=landmarks[name] ?? sizes[place.kind] ?? [44,48,35,31]
  const neighbors=sites.filter(q=>!q.major && q!==place && Math.hypot(q.x-x,q.y-y)<2*Math.max(l,r,t,b))
  const points=[]
  for(let i=0;i<96;i++){
    const a=i*Math.PI/48, dx=Math.cos(a), dy=Math.sin(a)
    const shape=1/Math.hypot(dx/(dx<0?l:r),dy/(dy<0?t:b))
    let radius=shape*(.92+.05*Math.cos(5*a+x)+.03*Math.sin(9*a+y))
    // Stop at the bisector so adjacent places never claim each other's pins.
    for(const q of neighbors){
      const u=q.x-x,v=q.y-y, dot=dx*u+dy*v
      if(dot>0) radius=Math.min(radius,(u*u+v*v)/(2*dot))
    }
    points.push((x+dx*radius).toFixed(2)+','+(y+dy*radius).toFixed(2))
  }
  return 'M'+points.join(' ')+'Z'
}
