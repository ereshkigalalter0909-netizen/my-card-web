import type { ZhutianGameState } from './gameState'
import { treasureLore } from './catalog.ts'

type Lore = { 来源: string; 辨识: string; 用途: string; 品级?: string }
const catalogArt: Partial<Record<string, { src: string; alt: string }>> = {}
const lore: Record<string, Lore> = {
  玄翎雀: { 来源: '原在栖霞岭松林中筑巢，常绕着断剑坪的旧阵盘旋。陆沉夜巡时替它解开了缠足的残符，随后在廊下以一缕灵息结契。', 辨识: '体形不过掌长，翅羽近墨，尾端微泛冷光。嗅到新鲜灵息时会先收翼，再向来处连点三下。', 用途: '神通「寻踪」适合在附近追查残留阵纹或行迹。穿过雨幕时需要先辨风向，混杂的灵息容易让它折返。' },
  雪衣蚕: { 来源: '生在听雨绣房的旧桑匣中，曾随残绣一同封存。绣机复动后，它才沿断针吐出第一根丝。', 辨识: '通体乳白，吐丝遇到水汽会呈银灰色。', 用途: '可让它沿绣纹探查灵息走向，适合辨认被遮去的落款。' },
  灰翎鸽: { 来源: '原是青阳顾氏用来传送契约副本的信鸽。', 辨识: '翎尖灰白，脚环留有青阳城的门籍刻记。', 用途: '熟悉议事厅与后堂之间的路线，可循旧印上的灵息追查往来者。' },
  伏鳞蝎: { 来源: '藏于噬龙窟龙骸眼眶下方，靠啮食蛊壳上的残渣存活。', 辨识: '骨鳞贴伏，尾钩近乎透明，遇阴湿石面时伏行无声。', 用途: '可在窄缝里追查龙眼蛊的气息，靠近活虫时会先敲击石面示警。' },
  沙魇蜥: { 来源: '西漠灰烬渡的伏沙灵兽，习惯候在余火下取暖。', 辨识: '沙色斑纹遇热加深，侧腹的黑线随呼吸伸缩。', 用途: '善循余温查找路径，可用来辨认逆燃灯芯掉落的灰烬。' },
  穴耳鼠: { 来源: '穴居第七矿道的旧支井，常叼漏刻换班簿的纸边筑巢。', 辨识: '双耳短圆，前爪硬如小凿，察觉井下动静时会贴地静听。', 用途: '可追查封井后仍在活动的人与矿车。' },
  纸翎鸦: { 来源: '九龙墓随葬的纸鸦受镇魂纸灵息浸润，开墓后有了活动迹象。', 辨识: '双翼薄如纸，翎骨隐约有朱文。', 用途: '可循镇魂符纸找到棺行的方向，风大时难以维持飞行。' },
  青背海獭: { 来源: '平日藏在沉舟湾的断桅下，会拾起潮水送来的船签。', 辨识: '背毛深青，爪缝常有盐晶，换气时只露鼻端。', 用途: '适合追查被潮水移走的道具，也能沿旧船航线寻找散落线索。' },
  火羽岩雀: { 来源: '七灯谷守灯人在祖龛旁放养的岩雀。', 辨识: '腹羽有暗赤光，靠近命灯时会抖落极细的火星。', 用途: '能在七道灰痕之间循灯火残留的灵息寻踪。' },
  铜衣尸: { 来源: '存于刻有镇魂铭的乌木棺中，棺口用青铜封板压住。', 辨识: '肤色近旧铜，动作迟缓，尚处封棺静养状态。', 用途: '神通「铜衣护身」可承挡近处冲击，适合护住险地里狭窄的出口。' },
  巡山甲: { 来源: '取废阵木甲重制，曾用于山门交接物资与巡查山道。', 辨识: '膝节嵌有照地铜片，令牌不响时保持待命。', 用途: '主要用于搬运与追迹，适合指派它先查一段无人路面。' },
  回灵丹: { 来源: '外门补给常用丹剂，药丸以草纸裹封，纸上刻有丹炉批记。', 辨识: '丹衣呈青灰色，掰开后有淡淡的甘草香。', 用途: '服下一枚恢复 12 点灵力，最高恢复到灵力上限。灵力已满时无法使用。' },
  青纹玄铁: { 来源: '从寒泉与岩壁相接处采得，外门在清理试阵废料时也会留下零星碎块。', 辨识: '乌黑铁体上有细窄的青纹，受热时青纹会变得明亮。', 用途: '可作为低阶兵刃的修补与锻炼材料。适合先存入储物栏，待有炼器途径时使用。' },
  镇煞铜铃: { 来源: '外门常备的探路法器，铃腹刻有镇煞铭。', 辨识: '铃舌呈乌铜色，静止不鸣，注入少量灵气后会显出声纹。', 用途: '佩于身上可辨识一丈内阴煞的流向。可在储物栏中装备，在功法中卸下。', 品级: '下品法器' },
  寒铁长剑: { 来源: '剑胚为北原寒铁所锻，入门试阵时随身服役。', 辨识: '剑锋平直，刃面留有几处试阵造成的细小缺口。', 用途: '可配合惊鸿一剑感知阵眼走势，也是角色当前的本命法宝。', 品级: '下品法器' },
  照骨灯: { 来源: '外门巡夜备用的辅助法器，常悬于阵门内侧。', 辨识: '灯焰压得很低，照到沉积阴煞时泛青。', 用途: '适合夜巡与辨别路面旧痕，可辅助检查残阵。' },
  避厄朱印: { 来源: '以丹砂拓印后压入封帖，可在系统商城兑换或从补给中抽取。', 辨识: '印心深红，印面边缘留有一圈不规则的烧痕。', 用途: '持有时压制阵煞警示，库存可在储物栏的红尘杂物中查看。', 品级: '一品符印' },
  红色发绳: { 来源: '沈青禾幼时所佩，在断剑坪夜巡时再度出现。', 辨识: '发绳内侧以银线织成一个「归」字，绳尾留有新鲜血痕。', 用途: '可向沈青禾打听来历，推进相关红尘支线。', 品级: '凡品' },
  听尘蛊: { 来源: '在沿山道积水的泥土中寻得，常伏在石板底下。', 辨识: '盘成小团时与尘粒相似，听到连过三步才探出触须。', 用途: '协助辨别近处足音的轻重与来向，较适合夜巡和探查。' },
  照影蛊: { 来源: '通常藏在阴湿石缝中，能感到刚离去的光影。', 辨识: '腹下有三枚浅色细斑，目前处于休养中。', 用途: '用来循残留气机回看一息前的光影，效果会受风雨和新脚印影响。' },
  太乙养气诀: { 来源: '天剑门外门入门课所授，陆沉夜巡前曾用它收束灵息。', 辨识: '功法重呼吸衔接与静守丹田，行诀时应保持灵息顺行。', 用途: '稳固经脉，适合基础调息与长时巡山。' },
  听雪吐纳法: { 来源: '取雪落无声的意象编成，常作入门后的辅修。', 辨识: '只记三段短息，由浅入深，动作极轻。', 用途: '适合静守灵台，逐步收敛游散的灵息。', 品级: '黄阶下品' },
  归息篇: { 来源: '小卖部收录的短篇吐纳术，兑换后记入辅修功法。', 辨识: '一息引百息的手诀只写了半页，其余为批注。', 用途: '首次兑换增加 10 点修炼进度，每条分支限购一次。', 品级: '黄阶中品' },
  惊鸿一剑: { 来源: '外门教习传下的剑路，以步法衔接剑意。', 辨识: '起手只向前换半步，借重心变化寻出破绽。', 用途: '适合试探阵眼与观察对手防守，当前造诣为初窥门径。', 品级: '黄阶中品' },
}

export function catalogGrade(name: string, marker: string, isCurio: boolean) {
  return lore[name]?.品级 ?? (isCurio ? '凡品' : undefined) ??
    (/[品阶]/.test(marker) ? marker : undefined)
}

// 开局之间的信物归属与现状不同，具体经历仍以当前存档的记载为准。
const keepsakes: Record<string, string> = {
  宗门令牌: '玲珑绣阁授给圣子的身份令牌。令面上细密的花纹仿着绣线的走向，一道压着一道，翻到背面，才看得清藏在花纹里的宗门印记。昔日在阁中行走，旁人远远见了这方令牌，便知道来人的身份。如今令牌还在，那一声「圣子」却已成了旧事。',
  红色发绳: '一截寻常的红绳，绕在指尖时，能摸到绳结上细小的起伏。绳身有一处被揉得格外柔软，像是曾有人无数次在同一个地方打结，又耐心地将它解开。修士惯用神识辨认法器，唯独这样一件随身旧物，得握在掌心，才知道自己为什么舍不得丢。',
  药神令: '药神谷用来礼遇贵客的令信。谷中门人认得令上的印记，持令之人纵然从未踏进过山门，也可凭它向谷中表明来意。对一个身负重伤、又举目无亲的人而言，这块令牌最可贵之处，便是到了药神谷门前，还有人肯停下来听他说完求医的缘由。',
  定亲玉佩: '柳飞絮珍重的定亲信物。玉身温润，边角被长年摩挲得圆滑，握久了便分不清哪一分是玉的温度，哪一分是掌心的暖意。旁人争论这桩婚事的利害时，她把玉佩攥在手里，始终不肯松开。于她而言，当年许下的那句话，至今仍然作数。',
  '阴阳转生蛊(空壳)': '阴阳转生蛊留下的空壳。薄壳上还看得清蛊虫蜷伏时一节一节的轮廓，迎着光，里面却已空空荡荡。阴蛊之力尽数耗在澹台烬瑶体内，纵然把残壳保存得再完好，也唤不回那一缕生机。留下它的人，记着的是当初动用此蛊的那一刻。',
  玄黑古道袍: '从古墓中醒来时便穿在身上的旧道袍。远看通体玄黑，抬袖迎光，方能看见深浅相间的暗纹自袖口延至衣襟。那些纹路的式样十分古老，随着衣褶时隐时现。墓中岁月已难细数，这一身衣裳倒还留着当年入眠时的模样。',
  灵石: '修行界各地商铺与拍卖行通行的钱币。灵石中蕴着天地灵气，隔着晶莹的石皮，隐约可见一缕清光。寻常坊市里，几枚灵石便能让摊主停下招呼，取出压在匣底的药材。到了拍卖场上，一件罕见法宝喊出的价钱，往往要以整袋灵石来计。',
}

export function detailRecord(state: ZhutianGameState, row: readonly string[], native = false) {
  const [category, name, summary, marker, spirit, skill] = row
  const player = state.用户面板
  const bag = player.背包
  const known = native ? undefined : lore[name]
  if (category === '本命法宝') {
    const facts = [['分类', category], ['品级', marker], ['认主', '已认主']]
    if (spirit) facts.push(['器灵', spirit])
    if (skill) facts.push(['必杀技', skill])
    const story = treasureLore(name) || (known && [known.来源, known.辨识, known.用途].join(''))
    const description = story || (summary.length >= 70 ? summary : [
      name + '是' + player.姓名 + '的本命法宝。自认主之日起，此宝便与主人的心神相系。平日静坐吐纳，主人以自身灵力温养此宝，日久渐渐熟悉它的气机。临阵之时，心念才动，法宝已有感应。',
      spirit && '此宝之中寄有器灵「' + spirit + '」。',
      skill && '御使此宝时，可施展「' + skill + '」。',
      summary && '\n' + summary,
    ].filter(Boolean).join(''))
    const sections = [{ title: '法宝介绍', text: description }]
    if (story && summary && !story.includes(summary)) sections.push({ title: '当前记载', text: summary })
    return { type: 'equipment' as const, facts, sections, image: catalogArt[name] }
  }
  const beast = state.灵兽面板.find(entry => entry.名称 === name)
  const insect = state.蛊.find(entry => entry.名称 === name)
  const material = [...bag.丹药, ...bag.材料].find(entry => entry.名称 === name)
  const equipment = bag.未装备法宝.find(entry => entry.名称 === name)
  const curio = bag.红尘杂物.find(entry => entry.名称 === name)
  const person = state.角色面板.find(entry => entry.姓名 === name)
  const owned = material ?? curio
  const grade = beast?.品阶 ?? insect?.品阶 ?? material?.品阶 ?? equipment?.品阶 ?? curio?.品阶 ?? (native ? undefined : catalogGrade(name, marker, !!curio))
  const facts = [
    ['分类', beast?.类型 ?? (insect ? '灵蛊' : category)],
    [grade ? '品级' : person ? '境界' : '归档', grade ?? person?.境界 ?? marker],
  ]
  if (beast) facts.push(['状态', beast.状态], ['神通', beast.神通.join('、')])
  if (insect) facts.push(['状态', insect.状态])
  if (owned) facts.push(['持有', `${owned.数量} 件`])
  if (equipment || player.装备栏.includes(name)) facts.push(['状态', player.装备栏.includes(name) ? '已装备' : '可装备'])
  if (category === '本命功法') facts.push(['修炼进度', `${player.修炼进度} / 100`])
  if (person) facts.push(['所在界域', person.所在界域], ['关系', person.关系阶段])
  const treasure = native && (curio || equipment || ['装备栏','辅助法宝'].includes(category)) ? treasureLore(name) : ''
  const extra = treasure || (native && curio && Object.hasOwn(keepsakes, name) ? keepsakes[name] : '')
  const sections = [{ title: treasure ? '法宝介绍' : '图鉴介绍', text: extra || (known?.来源 ?? summary) }]
  if (extra && summary && summary !== '无' && !extra.includes(summary)) sections.push({ title: '当前记载', text: summary })
  if (known) {
    sections.push({ title: '外观辨识', text: known.辨识 }, { title: '用途与特性', text: known.用途 })
  } else if (beast && beast.神通.length) {
    sections.push({ title: '神通与习性', text: `可施展「${beast.神通.join('、')}」。当前记录为「${beast.状态}」，可在需要追查线索时观察它的反应。` })
  } else if (!native && (material || equipment || curio || insect)) {
    sections.push({ title: '用途与特性', text: material?.效用 ?? equipment?.效用 ?? curio?.描述 ?? insect?.作用 ?? summary })
  } else if (person) {
    sections.push({ title: '羁绊记录', text: person.羁绊记忆.join(' ') })
  }
  const type: 'beast' | 'insect' | 'material' | 'equipment' | 'person' | 'record' =
    beast ? 'beast' : insect ? 'insect' : material ? 'material' : treasure || equipment || player.装备栏.includes(name) ? 'equipment' : person ? 'person' : 'record'
  return { type, facts, sections, image: catalogArt[name] }
}
