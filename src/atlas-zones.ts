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

// Spirit coastlines use the full 1672 × 941 plate.
export const spiritPaths:Record<string,string> = {
  颛顼大陆:contour(edge('176,191 239,146 314,127 394,60 544,25 634,70 745,43 832,6 907,5 968,54 1081,18 1170,57 1273,40 1320,105 1437,66 1507,116 1609,183 1561,218 1469,230 1647,269 1527,340 1406,308 1500,280 1286,215 1237,273 1112,260 971,305 844,295 707,346 603,354 458,383 408,366 475,338 339,337 221,278 300,234 218,228')),
  皦辟大陆:contour(edge('0,123 105,157 218,235 181,296 314,358 246,375 381,406 439,389 486,443 590,496 517,542 400,576 522,586 625,639 551,720 431,782 368,734 199,732 112,702 19,619 0,487 0,397')),
  皞荼大陆:contour(edge('630,431 718,403 757,375 905,316 1057,286 1115,327 1274,266 1384,308 1446,375 1550,362 1672,290 1672,606 1580,682 1411,698 1328,647 1120,643 1188,591 988,598 923,557 851,534 946,496 800,514 719,459')),
  南皋大陆:contour(edge('423,830 523,782 598,731 649,647 731,683 866,746 1013,696 1102,748 1244,716 1335,688 1540,716 1467,750 1469,797 1389,809 1298,856 1123,883 995,916 762,917 563,877')),
  钧天溟海域:contour(edge('374,373 508,373 642,347 859,305 779,366 696,386 637,427 705,465 784,457 732,493 824,472 804,513 916,496 864,545 1001,565 951,613 1115,585 1182,597 1122,639 1288,648 1150,728 1010,701 866,739 734,687 646,647 591,700 612,631 509,581 405,573 490,547 576,503 518,470 482,427 456,392')),
}

// Small cloud scrolls follow the tangent of a shared border, in overview coordinates.
type Scroll = [number, number, number]
const peaks:Scroll = [507,127,-22]
const pass:Scroll = [605,253,15]
const bend:Scroll = [383,350,-10]
const delta:Scroll = [689,472,-4]
const hills:Scroll = [995,577,11]
const bay:Scroll = [931,802,-1]
const cliffs:Scroll = [156,605,-23]
const gulf:Scroll = [1264,268,157]
export const scrolls:Record<string,Scroll[]>={
  北原:[peaks,pass], 北海:[peaks], 西漠:[bend,cliffs], 中州神陆:[pass,bend,delta],
  南疆:[delta,hills,cliffs,bay], 南海:[bay], 东荒妖域:[gulf,hills], 东海:[gulf],
  灵域:[[144,96,-5]], 东瀛:[[1199,538,-67]], 西海:[[31,387,-68]],
}

// 魔界横卷 1672 × 941。相邻区域复用山脊、黑沼和两道海岸的折线。
const dunesNorth=edge('667,0 698,58 681,145 626,163 573,231 610,247')
const dunesEast=edge('610,247 595,293 524,340 476,326 444,341 366,413 350,430')
const dunesSouth=edge('350,430 293,420 243,454 178,442 132,458 83,433 0,459')
const highlands=edge('610,247 670,259 786,246 836,222 924,207 1015,303 1032,363 1111,411')
const highCoast=edge('1111,411 1185,420 1212,385 1287,357 1339,358 1370,379')
const riftNorth=edge('1370,379 1405,314 1476,254 1552,261 1619,235 1672,230')
const riftWest=edge('1370,379 1397,413 1468,433 1426,459 1363,438 1344,460 1371,476 1322,514 1400,532 1496,563 1450,596')
const riftSouth=edge('1450,596 1496,610 1570,583 1614,594 1672,556')
const citadelCoast=edge('1111,411 1148,428 1088,447 1031,467 1059,505 977,514 943,534 892,531 866,548 797,557 825,577 774,590 727,596 713,606')
const marsh=edge('350,430 305,461 349,497 208,522 216,549 269,587 394,618 341,650 456,663')
const citadelSouth=edge('456,663 503,618 566,577 624,575 687,621 713,606')
const wasteland=edge('456,663 399,702 328,724 344,769 282,820 313,873 244,941')
const darkCoast=edge('713,606 727,628 765,637 721,659 794,644 779,660 862,679 812,708 860,730 908,749 985,728 1061,741 1126,717 1159,737')
const strait=edge('1159,737 1194,710 1259,672 1328,622 1388,599 1450,596')
const outerCoast=edge('1159,737 1246,723 1254,756 1135,783 1169,804 1077,819 1104,853 1244,862 1240,876 1331,889 1264,941')
for (const line of [dunesNorth,dunesEast,dunesSouth,highlands,highCoast,riftNorth,riftWest,riftSouth,citadelCoast,marsh,citadelSouth,wasteland,darkCoast,strait,outerCoast]) {
  junctions.add(line[0])
  junctions.add(line.at(-1))
}
for (const p of ['0,0','0,941','1672,0','1672,941']) junctions.add(p)
export const demonPaths:Record<string,string> = {
  焚暝沙海:contour(['0,0',...dunesNorth,...dunesEast,...dunesSouth]),
  五煞擎峰:contour([...back(dunesNorth),'1672,0',...back(riftNorth),...back(highCoast),...back(highlands)]),
  幽垓墟:contour([...highlands,...citadelCoast,...back(citadelSouth),...back(marsh),...back(dunesEast)]),
  莽瘴荒原:contour([...back(dunesSouth),...marsh,...wasteland,'0,941']),
  黯萼山系:contour([...back(wasteland),...citadelSouth,...darkCoast,...outerCoast]),
  浊元冥海:contour([...highCoast,...riftWest,...back(strait),...back(darkCoast),...back(citadelCoast)]),
  两界罅地:contour([...riftNorth,...back(riftSouth),...back(riftWest)]),
  浮魔屿群:contour([...strait,...riftSouth,'1672,941',...back(outerCoast)]),
}

// Four clockwise shores traced in the 1672 × 941 overview. The opposite
// winding of the outer frame keeps the sea hit area off all four domains.
const immortalLand = {
  昧谷仙域:contour(edge('0,75 87,79 205,69 277,124 352,130 416,184 471,210 546,242 631,281 527,308 654,352 644,410 592,416 527,468 613,519 579,562 511,588 464,651 399,645 379,681 282,714 417,758 383,825 313,854 270,886 538,941 0,941 0,730 0,395')),
  玄方仙域:contour(edge('396,129 502,91 637,65 729,48 832,62 964,54 1032,68 1216,40 1372,58 1256,96 1369,99 1479,71 1617,106 1591,131 1660,169 1606,199 1537,200 1501,168 1434,178 1457,205 1324,229 1251,210 1184,238 1127,223 1021,275 933,271 866,284 709,241 648,248 585,205 527,181 620,148 475,148')),
  灵威仙域:contour(edge('844,427 904,373 974,375 1015,354 968,329 1000,292 1047,265 1123,254 1160,263 1200,252 1237,266 1289,308 1252,351 1302,328 1345,282 1381,305 1416,225 1459,218 1505,272 1594,211 1654,224 1631,298 1668,344 1666,436 1649,522 1660,563 1624,599 1600,692 1563,660 1499,606 1384,551 1228,575 1185,526 1119,540 1035,494 980,493 934,444 897,453')),
  朱明仙域:contour(edge('413,719 455,662 512,638 554,646 601,681 656,666 725,621 863,664 983,647 1019,596 1079,574 1188,601 1235,644 1209,669 1336,666 1397,717 1547,747 1484,821 1367,842 1310,885 1208,900 1150,869 1015,930 718,899 642,923 456,861 486,811 435,792 489,748')),
}
export const immortalPaths:Record<string,string> = {
  ...immortalLand,
  天渊海:'M0 0V941H1672V0Z'+Object.values(immortalLand).join(''),
}
