import type { DifficultyLevel } from './session'

export const budgets = { 简单:99999, 困难:1000, 真实修仙:500, 全员恶仙:200 }
export const attributes = {
  魅力:[1,100,'相貌评价与言辞可信度'], 力量:[1,100,'负重、角力与近战'],
  智力:[20,100,'辨伪、悟性，入世后固定'], 体质:[40,100,'基础生命，随境界成长'],
  法力:[1,200,'基础灵力，随境界成长'], 感知:[1,100,'察觉异动，随境界成长'],
  气运:[1,100,'机缘与化险，奇遇可改变'],
} as const
export type Stat = keyof typeof attributes
export const statNames = Object.keys(attributes) as Stat[]
export const aptitude = {
  丁:[0,50,0.5], 丙:[30,30,1], 乙:[100,14,1.4], 甲:[300,5,1.75], 十绝体:[600,1,2],
} as const
export type Grade = keyof typeof aptitude
export const grades = Object.keys(aptitude) as Grade[]
export const physiques = {
  沧澜归墟体:'水灵根 · 身纳百川，可卸水势、聚水成渊，水法进境极快，能蓄海量水元。',
  赤燎焚天体:'火灵根 · 离火自生，凡火与低阶异火难伤，火术附灼痕，火道破境阻力锐减。',
  苍岑镇岳体:'土灵根 · 厚土固身，地气自聚，可借山川地脉护体稳基，不易走火入魔。',
  青芜长生体:'木灵根 · 生机绵长，伤愈极快，亲和灵植，木元滋养万物，易得延寿之益。',
  碎星裂虹体:'金灵根 · 筋骨如金，杀伐破甲，炼化金石灵气极快。',
  罡风逐虚体:'风灵根 · 御风轻捷，风术省力，可引罡风护身远遁，擅闯风域。',
  玄霆紫霄体:'雷灵根 · 身藏紫霄雷种，万雷不侵，雷法威力大增，能借天劫淬体悟道。',
  幽影冥罗体:'阴灵根 · 善隐匿幻扰，阴法难察，幽境来去自如，阴寒真元侵蚀神魂。',
  曦光昭明体:'阳灵根 · 纯阳辟邪，净化克鬼，神魂稳固，难受迷魂幻术侵扰。',
  北冥冰魄体:'冰灵根 · 寒魄自凝极寒冰息，冰术威力暴涨，冰法修行一日千里。',
}
export const prices = {黄:50,玄:100,地:300,天:1000}
export const powers = {
  黄:{
    巧手:'对寻常目标行窃大多能得手，遇修士神识仍须小心。',
    能言善辩:'寻常交谈中，普通人更愿相信你的解释。',
    厨艺精湛:'同样的食材做得更香，宴请容易博得好感。',
    强运:'失足坠崖、塌方等意外至多重伤，不会因此身亡。',
    辨草:'从叶脉认出常见药草，少采到相似的杂草。',
    熟路:'走过一次的山道，雾中也能记住岔路。',
    识秤:'掂一掂货物便能察觉缺斤短两。',
    善价:'在小摊议价时常能讨到零头或添头。',
    识墨:'分得出新旧墨迹，容易发现契书补笔。',
    引火:'潮湿山林里也能用少量干柴生火。',
    静步:'放轻脚步时，不易惊动浅眠的凡人和小兽。',
    善泅:'熟悉水性，落水后能借水流自救。',
    慧鼻:'能嗅出饭菜变质和酒中常见的蒙汗药。',
    针线:'能缝补破衣、行囊，掩去寻常撕裂痕迹。',
    相马:'能看出坐骑脚力和疲态，少走冤路。',
    乡音:'听过一阵便会模仿当地口音，便于融入市井。',
    知礼:'熟悉拜帖与席次，初访世家不易失礼。',
    观云:'从云色和风向预判半日内的晴雨。',
    夜视:'借微弱月色也能看清近处的路面。',
    善饮:'寻常酒席上不易醉倒或失言。',
    留香:'衣袖常带淡淡草木香，初见时易令人放松。',
    辨矿:'能从碎石中挑出常见矿料。',
    捷足:'短途奔走更省力，赶路时容易追上商队。',
    记账:'过目记下日常收支，能察觉账目小错。',
    茶心:'烹茶得宜，容易打开沉默客人的话匣子。',
    结绳:'打出的绳结牢靠，攀岩与捆货不易脱落。',
    耐寒:'寻常风雪中不易冻僵手脚。',
    听泉:'在荒野中能凭微弱水声找到泉眼。',
    抚兽:'能安抚受惊的小兽，减少扑咬和逃窜。',
    临帖:'擅长摹写，抄录普通古籍时少有疏漏。',
  },
  玄:{
    身形矫健:'体质 +10，更容易摆脱追兵。',
    巧舌如簧:'即便证据不足，普通人也有中等概率相信你的说辞。',
    天资聪慧:'智力 +10，更容易识破骗局和话中矛盾。',
    明察秋毫:'感知 +15，容易辨出隐蔽的机关与埋伏。',
    力拔千钧:'力量 +15，更容易挣脱束缚或强开石门。',
    灵台清明:'受惊或疲惫时仍能专注施术，不易被打断。',
    逐迹:'能循断枝、余温和残留气息追踪数日内的行迹。',
    断毒:'察觉常见毒瘴和慢性毒性，能及时压制发作。',
    易容:'可借衣饰妆容蒙混普通守卫，神识探查仍能识破。',
    通兽语:'能理解灵兽的简单诉求，以交易避开冲突。',
    丹火入微:'炼丹成功率增加 10 个百分点。',
    锻火精纯:'炼器成功率增加 10 个百分点。',
    吐纳有方:'修炼速度提高 10%。',
    聚灵脉:'法力上限提高 15%。',
    护心劲:'受伤时抵消 10% 伤害。',
    望气:'近距离可察觉灵脉走向和珍宝逸散的灵气。',
    阵眼通识:'有时间勘察时，易找出寻常阵法的薄弱处。',
    游商旧识:'初到城镇容易结识行商，打听到稀缺货源。',
    寻穴:'能从地形找出可供藏身、疗伤或闭关的洞穴。',
    过目成诵:'读过的典籍与地图可精准复述，残卷更易拼合。',
  },
  地:{
    天赋卓绝:'在自身天资基础上，修炼速度提高 35%。',
    炼道宗师:'炼丹、炼器成功率直接增加 35 个百分点。',
    心如止水:'大概率免受幻术和媚术影响，受术后也易察觉。',
    铜皮铁骨:'受到的伤害减少 35%。',
    倾国之姿:'普通人大概率信服，主要角色对你言辞的信任权重提高 35%。',
    天听地视:'感知提高 50%，能从灵气涟漪察觉远处伏兵与暗门。',
    百脉通流:'法力上限提高 25%，逆转经脉疗伤时不易受反噬。',
    破阵法眼:'可看破同境阵法生门，辨出多数禁制的触发次序。',
    万兽朝宗:'同境及以下无主灵兽多愿亲近，可尝试收服或请其引路。',
    逢源之命:'气运权重提高 35%，探索遗迹更易遇见前人遗泽。',
  },
  天:{
    鸿运齐天:'气运权重提高 75%，绝境或必死局有中等概率出现转机。除敌人直接所致，环境等因素不能致死。',
    道法通玄:'修炼速度提高 50%，法力上限提高 30%，施法消耗减少 40%。',
    丹鼎宗师:'材料齐备、药龄达标时，炼丹炼器必定成功。',
    至尊仙胎:'普通人必信你的话且极少起疑，主要角色好感增长权重提高 10%，修炼速度提高 20%。',
    神秘小瓶:'携带翡翠小瓶，瓶中灵液吸收日月精华。以「催熟」加药名使用，每滴令一株灵植增长千年。',
  },
}
export type Tier = keyof typeof powers
export const tiers = Object.keys(prices) as Tier[]
const catalog = new Map(tiers.flatMap(tier=>Object.entries(powers[tier]).map(([name,text])=>[name,{tier,text}] as const)))
export function powerInfo(name:string) { return catalog.get(name) }
export type Build = {
  stats:Record<Stat,number>
  grade:Grade
  body?:keyof typeof physiques
  draws:number
  rolled?:Grade
  useRoll:boolean
  talents:string[]
}
export function freshBuild():Build {
  return {stats:{魅力:1,力量:1,智力:20,体质:40,法力:1,感知:1,气运:1},grade:'丁',draws:0,useRoll:false,talents:[]}
}
// A complete non-DIY character, affordable even on 全员恶仙 (200 points).
export function presetBuild(luck: unknown): Build {
  return {
    ...freshBuild(), grade: '丙',
    stats: { 魅力:20, 力量:20, 智力:35, 体质:65, 法力:25, 感知:20,
      气运: typeof luck === 'number' && luck > 0 ? luck : 50 },
  }
}

// The original opening card expresses both resources on a 0–100 scale.
export function openingAmount(percent: number, cap: number) {
  if (percent <= 0 || cap <= 0) return 0
  return Math.min(cap, Math.max(1, Math.round(cap * percent / 100)))
}

export function spent(b:Build){
  return statNames.reduce((s,k)=>s+b.stats[k]-attributes[k][0],0)+20*b.draws+
    (b.useRoll?0:aptitude[b.grade][0])+b.talents.reduce((s,k)=>s+prices[catalog.get(k)!.tier],0)
}
export function validBuild(b:Build,mode:DifficultyLevel='简单'){
  return !!b && !!b.stats && statNames.every(k=>Number.isSafeInteger(b.stats[k]) && b.stats[k]>=attributes[k][0] && b.stats[k]<=attributes[k][1]) &&
    grades.includes(b.grade) && (b.grade!=='十绝体'||!!b.body && Object.hasOwn(physiques,b.body)) &&
    Number.isSafeInteger(b.draws) && b.draws>=0 && (b.draws===0?b.rolled===undefined:grades.includes(b.rolled!)) &&
    typeof b.useRoll==='boolean' && (!b.useRoll||b.rolled===b.grade) &&
    Array.isArray(b.talents) && b.talents.length<=3 && new Set(b.talents).size===b.talents.length &&
    b.talents.every(k=>catalog.has(k)) && spent(b)<=budgets[mode]
}
export function draw(b:Build,random:number):Build {
  let value=random*100
  const grade=grades.find(k=>(value-=aptitude[k][1])<0)??'十绝体'
  return {...b,grade,rolled:grade,draws:b.draws+1,useRoll:true}
}
export function speed(b:Build){
  const has=(k:string)=>b.talents.includes(k)
  const weight=100+(has('天赋卓绝')?35:0)+(has('道法通玄')?50:0)+(has('至尊仙胎')?20:0)+(has('吐纳有方')?10:0)
  // Round once after all bonuses. Integer hundredths keep half-way values exact.
  const baseHundredths=Math.round(aptitude[b.grade][2]*100)
  return Math.round(baseHundredths*weight/1000)/10
}
export function craftChance(base:number,b?:Build,kind:'炼丹'|'炼器'='炼丹'){
  const has=(k:string)=>b?.talents.includes(k)
  return has('丹鼎宗师')?100:Math.min(100,base+(has('炼道宗师')?35:0)+(has(kind==='炼丹'?'丹火入微':'锻火精纯')?10:0))
}
