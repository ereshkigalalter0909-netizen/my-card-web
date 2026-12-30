import characters from './card/immortal-codex.json' with { type: 'json' }

// Resolve sub-locations that share a painted landmark within this realm only.
export const immortalAliases:Record<string,string> = {
  夏禾仙城:'夏禾城',
  无风冥狱:'幽月冥墟',太阴死国:'幽月冥墟',迎冥石阶:'幽月冥墟',无风寒原:'幽月冥墟',素纱冥街:'幽月冥墟',渡魂司:'幽月冥墟',
  玄天秘境:'真武秘境',真武道场:'真武秘境',玄龟山脉:'真武秘境',玄龟云脉:'真武秘境',通天石阶:'真武秘境',云海朴观:'真武秘境',
  绝灵葬龙渊:'北海龙墓',北极天渊海:'北海龙墓',封龙大阵:'北海龙墓',
  天庭:'天庭洞天',仙穹福地:'天庭洞天',凌霄天阙:'天庭洞天',宿命星轮殿:'监天塔',瑶池仙圃:'天庭洞天',镇魔天牢:'天庭洞天',
  浮翠仙山:'灵缘斋',翠微灵脉:'灵缘斋',灵缘正殿:'灵缘斋',栖霞仙阁:'灵缘斋',藏缘秘库:'灵缘斋',
  生死禁地:'生死门',两界魂门:'生死门',左死门:'生死门',右生门:'生死门',
  玄策山:'天剑仙派',玄都山:'天剑仙派',上清峰:'天剑仙派',御剑台:'天剑仙派',三清殿:'天剑仙派',试炼窟:'天剑仙派',思过崖:'天剑仙派',
  天地一家大爱盟:'大爱圣城',大爱盟:'大爱圣城',众生平等殿:'大爱圣城',老君山:'玉清道宫',
  落日神山:'落日山',射日峰:'落日山',观日断崖:'落日山',玄石草庐:'落日山',
  丹霞天柱峰:'衔日神殿',南天赤霞绝顶:'衔日神殿',曜阳正殿:'衔日神殿',残阳坛:'衔日神殿',万珍流光库:'衔日神殿',落羽温泉池:'衔日神殿',彤弓泊位:'停舟天台',
  元皇行宫:'人皇阁',玄龙殿:'人皇阁',
}

export const immortalCity:Record<string,string> = {
  太阴冥月殿:'幽月冥墟',南天登仙门:'天庭洞天',监天塔:'天庭洞天',寒玉冰心殿:'灵缘斋',
  镇魔塔:'天剑仙派',剑池:'天剑仙派',万象仙港:'大爱圣城',万宝仙市:'大爱圣城',停舟天台:'衔日神殿',月华瑶池:'人皇阁',
}

const residences:Record<string,string> = {
  羿幽华:'太阴冥月殿',颜天婵:'寒玉冰心殿',梅霜华:'寒玉冰心殿',月后:'月华瑶池',
}
export const immortalPeople:Record<string,{人物志:string[]}> = {}
export const immortalTitles = new Map([['千臂魔尊','幽魂魔尊'],['玄阳真人李伯阳','李伯阳']])
for (const {name,place,titles} of characters) {
  const home=place.split(' · ')[0]
  const site=residences[name] ?? immortalAliases[home] ?? home
  const group=immortalPeople[site] ??= {人物志:[]}
  group.人物志.push(name)
  for (const title of titles) if (title.length>1) immortalTitles.set(title,name)
}
// The codex spelling takes precedence over older cross-realm aliases such as 李伯阳.
for (const {name} of characters) immortalTitles.set(name,name)
immortalPeople.夏禾城.人物志.push('应龙')

// Static notes from the setting. The save supplies actual quest progress.
export const immortalLeads = [
  {uid:2193,sites:['天渊海','朱明仙域'],title:'四域舟路',hint:'四域陆路互绝。可在朱明各仙城打听跨海仙舟的船期，或寻找尚可启用的上古跨域传送仙阵。'},
  {uid:2309,sites:['夏禾城'],title:'茶楼里的异闻',hint:'有两名外来客正暗访飞升异象。茶楼、拍卖场和情报阁里，或能拼出太古凶兽犼与夺舍之术的线索。'},
  {uid:2293,sites:['幽月冥墟','太阴冥月殿'],title:'魂灯照归途',hint:'沿两列魂灯下到素纱冥街，向渡魂司打听冥墟魂籍。入界之后须记得，生人也已半只脚踏进幽冥。'},
  {uid:2314,sites:['真武秘境'],title:'云海问剑',hint:'循玄龟背上的石阶登顶。白玉广场前的玄天影是真武留下的考验，身后古观藏有北宸玄甲的线索。'},
  {uid:2220,sites:['北海龙墓'],title:'冰海锁龙',hint:'顺着九道锁链探查绝灵葬龙渊，辨明封龙大阵的阵心与天道锁龙钉的位置。'},
  {uid:142,sites:['南天登仙门','天庭洞天'],title:'叩问南天',hint:'持天庭仙诏可寻洞天门户。若想凭空间神通穿过星斗大阵，至少须有太乙金仙修为。'},
  {uid:142,sites:['监天塔'],title:'星轮垂丝',hint:'宿命星轮殿与高塔相邻。从殿中垂落的金丝，可窥天庭如何监察诸界。'},
  {uid:2296,sites:['灵缘斋','寒玉冰心殿'],title:'灵鉴照缘',hint:'山中灵缘鉴能应天庭星轮。若要探问因果推演一脉，可先拜访正殿，再问内山禁域的规矩。'},
  {uid:2311,sites:['生死门'],title:'生死两途',hint:'死路的安宁会消磨求生之念，生路白雾中又有忧患蛊。尚未入门，也须留心门外游荡的幽魂魔尊。'},
  {uid:282,sites:['剑池'],title:'旧剑择主',hint:'历代退下的剑都沉在池中。剑若自行浮出水面，才算认了来人。'},
  {uid:282,sites:['天剑仙派','镇魔塔'],title:'试炼窟的规矩',hint:'入窟试炼只许带一口剑、三日口粮，师长不得陪同。问清上清峰门规，再往后山去。'},
  {uid:223,sites:['大爱圣城','万象仙港','万宝仙市'],title:'万舟汇处',hint:'明面上的货路在万象仙港，来路难明的珍货则流向万宝仙市。两处的消息都绕不开大爱盟。'},
  {uid:223,sites:['东海之滨'],title:'群岛暗渡',hint:'沿岸灵峰和近海仙岛之间暗设传送阵。若要追寻大爱盟船队的去向，还须留意岸上动静。'},
  {uid:279,sites:['玉清道宫'],title:'七子伏魔',hint:'老君山上人烟稀少，李伯阳座下七子却能依北斗方位结成伏魔剑阵。'},
  {uid:2313,sites:['落日山'],title:'箭痕入山',hint:'崖壁上留着太古射日的箭痕，顺着箭意可望见观日断崖。大羿隐居山巅，百里之内已有威压。'},
  {uid:2290,sites:['衔日神殿','停舟天台'],title:'第八残阳',hint:'自彤弓泊位通传入殿，可在曜阳正殿探问射日神碑的旧事。祭坛上被金锁缚住的正是第八残阳。'},
  {uid:2308,sites:['人皇阁','月华瑶池'],title:'云阁寒意',hint:'后苑泉水依旧温润，玄龙殿深处却偶尔透出一丝阴冷死气。两处同在一条灵脉上，何以相差如此之大？'},
]
