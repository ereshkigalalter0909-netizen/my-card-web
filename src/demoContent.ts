import { BookOpen, Box, Map as MapIcon, Dog, ContactRound, ScanEye, Users } from 'lucide-react'

export const panels = [
  { key: 'daofa', name: '功法', icon: BookOpen, subtitle: '本命功法、辅修与神通' },
  { key: 'xumi', name: '储物栏', icon: Box, subtitle: '丹药、材料、法宝与红尘信物' },
  { key: 'atlas', name: '地图', icon: MapIcon, subtitle: '凡界与灵界舆图' },
  { key: 'lingshou', name: '灵兽', icon: Dog, subtitle: '契约灵兽、仙僵与傀儡' },
  { key: 'player', name: '角色面板', icon: ContactRound, subtitle: '修为、天资与身心状态' },
  { key: 'tianji', name: '天机', icon: ScanEye, subtitle: '黑伤魂系统 · 天命与纪要' },
  { key: 'hongchen', name: '红尘', icon: Users, subtitle: '相识的主要女角色与羁绊' },
] as const

export const openings = [
  ['天剑外门', '凡界 · 天南域', '雨夜值守，你在断剑坪见到一行被雨洗出的反刻符文。'],
  ['玲珑绣阁弃徒坠凡界', '凡界 · 绣阁遗址', '灵台尽封，你带着半卷残绣醒在废墟的雨声中。'],
  ['青阳城退婚', '凡界 · 青阳城', '宗族议事厅里，一封退婚书压在你的佩剑下面。'],
  ['万蛊噬龙窟', '灵界 · 南疆', '万蛊苏醒之前，你必须认出龙骸眼眶里的那一只。'],
  ['西漠万魔窟', '魔界 · 西漠', '劫灰顺着窟壁坠落，你手里的油灯只够烧半个时辰。'],
  ['北原矿场', '凡界 · 北原', '深井敲出三响，账册却说那条矿道已封十年。'],
  ['九龙古墓背棺', '冥界 · 九龙墓', '背上的棺材极轻，墓门石阶却寸寸陷了下去。'],
  ['东海沉舟遗孤', '凡界 · 东海', '潮退之后，旧船腹中传来一声与你相同的姓名。'],
  ['南疆古祠守灯人', '灵界 · 南疆', '古祠七盏命灯熄了六盏，仅剩你手里这一盏。'],
  ['云海渡劫客', '仙界 · 云上洲', '接引台上只有一道焦痕，仙籍却写着两人飞升。'],
  ['忘川摆渡人', '冥界 · 幽都', '渡船行至河心，最后一位客人拿出了你的往生钱。'],
  ['赤炉丹童', '凡界 · 丹霞谷', '封炉四十九日，炉中传来的却是师父的咳嗽声。'],
  ['镜湖鲛人', '灵界 · 沧溟', '月圆之夜，你的倒影先一步游上了岸。'],
  ['孤城夜巡使', '凡界 · 朔方', '城门落锁后，巡夜册上多出一条早已焚毁的街。'],
  ['天工傀儡师', '灵界 · 云岭', '你拆开失灵的木偶，发现一颗仍在跳动的玉心。'],
  ['烬海囚徒', '魔界 · 炎狱', '烬海退潮，困住你的锁链第一次松开了。'],
  ['星阙司历官', '仙界 · 中天', '你在星历上勾去昨日，却发现明日已经被人撕走。'],
  ['黄泉纸扎匠', '冥界 · 阴山', '刚点过眼的纸人叩响窗棂，要你替它赎回真身。'],
  ['归墟听潮者', '凡界 · 南海', '海水一夜退去三十里，沉没百年的钟楼响了。'],
] as const

export const actions = [
  { id: 'inspect', title: '探查阵纹', hint: '灵力 −8 · 修为 +6', spirit: -8, progress: 6, health: 0, points: 0, text: '你拂去石缝里的积水，以灵力循着断纹探入阵眼。两道本应相扣的符记一正一反，倒像是有人刻意为之。待余光散尽，你记下了阵眼改换的位置。' },
  { id: 'ask', title: '询问沈青禾', hint: '好感 +8 · 源点 +5', spirit: 0, progress: 0, health: 0, points: 5, text: '沈青禾把灯举过眉骨，确认石阶尽头无人，才说值夜名单被换过。她从袖中递出一角湿透的纸，纸上赫然写着戒律堂的印记。' },
  { id: 'enter', title: '踏入断剑坪', hint: '生命 −12 · 修为 +12', spirit: 0, progress: 12, health: -12, points: 0, text: '鞋底迟迟踩不到地，数道剑影从石坪里翻出。你以肩承住擦过的剑气，退回石阶时，已将这门残阵的杀机记进经脉。' },
  { id: 'rest', title: '调息观望', hint: '灵力 +10 · 生命 +4', spirit: 10, progress: 0, health: 4, points: 0, text: '你退至廊下，把灯移到脚边。随着呼吸渐稳，石坪那头的脚步声也逐渐清楚起来。你记下了来人的方向。' },
] as const

export const goods = [
  { id: 'pill', name: '回灵丹', category: '灵丹妙药', price: 15, description: '从一品丹师处收来的小瓶。服用可恢复 12 点灵力。' },
  { id: 'iron', name: '青纹玄铁', category: '法宝蛊虫', price: 25, description: '寒泉下蕴出的二品材料，可用以修补兵刃。' },
  { id: 'art', name: '归息篇', category: '功法神通', price: 40, description: '吐纳间以一息对百息，研读增加 10 点修炼进度。' },
  { id: 'charm', name: '避厄朱印', category: '气运特殊', price: 30, description: '以丹砂拓下的一次性符印，可用来避开山门外的阴煞。' },
] as const

export const openingWorlds = [
  { person: '陆沉', faction: '天剑门外门', domain: '天南域', region: '栖霞岭', scene: '断剑坪', kind: '宗门外门', contact: '沈青禾', clue: '反刻阵纹', item: '红色发绳', trade: '巡阵', companion: '玄翎雀', art: '太乙养气诀', system: '黑伤魂系统', second: '「把灯移开。」沈青禾从石阶暗处走了出来。她手里的一截红绳沾了血，值夜的铜牌却是干的。', route: '巡夜的石阶' },
  { person: '苏绫', faction: '玲珑绣阁旧籍', domain: '天南域', region: '玲珑绣阁遗址', scene: '听雨绣房', kind: '宗门遗址', contact: '桑微', clue: '断针上的绣印', item: '半卷残绣', trade: '织符', companion: '雪衣蚕', art: '藏针诀', system: '千问GO', second: '熄了十年的绣机自行走了一针，勾出你被逐那日的衣角。桑微从梁后拨开积灰，让你看残绣背面的落款。', route: '梁上的绣机' },
  { person: '顾迟', faction: '青阳顾氏', domain: '天南域', region: '青阳城', scene: '顾家议事厅', kind: '世家府邸', contact: '叶闻溪', clue: '婚书封缄', item: '青玉婚佩', trade: '辨契', companion: '灰翎鸽', art: '青阳引气篇', system: '千问GO', second: '叶闻溪把茶盏移开，露出桌底封着的一纸旧契。她让你先看见证人一栏，再决定要不要接那封退婚书。', route: '议事厅后堂' },
  { person: '万霁', faction: '南疆散修', domain: '南疆', region: '噬龙窟', scene: '龙骸眼眶', kind: '蛊道秘境', contact: '乌漆', clue: '龙眼蛊壳', item: '虫纹骨哨', trade: '辨蛊', companion: '伏鳞蝎', art: '驭息蛊经', system: '黑伤魂系统', second: '龙骸的右眼传来细细的啮咬声。乌漆按住你的手腕，示意你先分清亮光来自蛊眼还是石壁上的菌丝。', route: '龙骸脊骨' },
  { person: '宁烛', faction: '西漠游修', domain: '西漠', region: '万魔窟', scene: '灰烬渡', kind: '魔窟', contact: '赤函', clue: '逆燃灯芯', item: '黑铜灯罩', trade: '炼火', companion: '沙魇蜥', art: '余烬引火术', system: '异火系统', second: '油灯火苗倒卷进灯盏。赤函捧着一瓢无风自散的灰，问你愿不愿沿灰落的方向找出口。', route: '灰瀑后的石槽' },
  { person: '陈砾', faction: '北原矿籍', domain: '北原', region: '寒铁矿场', scene: '第七矿道', kind: '矿道', contact: '石闻', clue: '漏刻换班簿', item: '缺角工牌', trade: '辨矿', companion: '穴耳鼠', art: '地息锻骨法', system: '千问GO', second: '石闻用镐柄敲回三响，井下正好安静了一息。他举灯向你照见矿壁上新刻的名字，墨还没有干。', route: '废弃绞盘' },
  { person: '殷舟', faction: '背棺人', domain: '北阴域', region: '九龙古墓', scene: '九级葬阶', kind: '阴墓', contact: '梁陌', clue: '棺缝镇魂纸', item: '九结棺索', trade: '镇棺', companion: '纸翎鸦', art: '引阴守息篇', system: '黑伤魂系统', second: '梁陌先一步跨过第九阶，背后的灯影却留在原处。他转头看你，叫你别数棺内的叩击声。', route: '第九级石阶' },
  { person: '江漪', faction: '东海漂客', domain: '东海', region: '沉舟湾', scene: '倒扣的旧船', kind: '潮汐遗迹', contact: '闻潮', clue: '倒写舱籍', item: '浸盐船签', trade: '听潮', companion: '青背海獭', art: '回潮息法', system: '千问GO', second: '闻潮把船签放在水面，船签逆流回到破窗下。有人用你记不得的笔迹，把一份航路写在它的背面。', route: '斜断的桅杆' },
  { person: '祝灯', faction: '古祠守灯人', domain: '南疆', region: '七灯谷', scene: '祖祠石龛', kind: '祭祀遗址', contact: '禾昭', clue: '逆刻灯序', item: '命灯铜盖', trade: '守灯', companion: '火羽岩雀', art: '七灯静息篇', system: '异火系统', second: '禾昭将熄灭的六盏灯一一移开，石龛底下现出七道灰痕。还亮着的那盏灯恰被放在了最后一道上。', route: '祖龛背面' },
  { person: '季衡', faction: '渡劫散修', region: '白玉京', scene: '接引台', kind: '飞升台', contact: '照白', clue: '双名仙籍', item: '焦玉简', trade: '观雷', companion: '引雷鹤', art: '九霄引雷篇', system: '千问GO', second: '照白把仙籍迎光展开，第二个名字正从你的影子里浮上来。', route: '云梯尽头', domain: '云上洲' },
  { person: '闻舟', faction: '忘川渡司', region: '忘川', scene: '渡口', kind: '阴河', contact: '孟迟', clue: '钱背刻痕', item: '往生钱', trade: '渡魂', companion: '灯鱼', art: '引魂经', system: '黑伤魂系统', second: '孟迟说这枚钱已经付过一次船资。她指向水面，另一艘船正倒着驶来。', route: '芦苇深处', domain: '幽都' },
  { person: '林焰', faction: '赤炉院', region: '丹霞谷', scene: '地火室', kind: '丹房', contact: '余秋', clue: '炉底丹砂', item: '旧丹方', trade: '炼丹', companion: '火尾狐', art: '离火丹经', system: '异火系统', second: '余秋从门缝递来一张丹方，最后一味药被改成了你的生辰。', route: '炉后暗门', domain: '丹霞谷' },
  { person: '澜音', faction: '镜湖水府', region: '琉璃湾', scene: '月汀', kind: '水府', contact: '沐弦', clue: '岸边鳞印', item: '鲛珠', trade: '织水', companion: '银鳍鲤', art: '沧浪心诀', system: '千问GO', second: '沐弦拾起一片银鳞，鳞上倒映着一座水下城池，城门刚刚打开。', route: '湖底长街', domain: '沧溟' },
  { person: '谢砚', faction: '镇夜司', region: '雁回城', scene: '鼓楼', kind: '边城', contact: '秦野', clue: '焦黑街名', item: '巡夜令', trade: '听风', companion: '夜枭', art: '定风诀', system: '黑伤魂系统', second: '秦野把更鼓敲了三下。远处响起第四声，消失的街道在雾中亮起灯火。', route: '旧城巷口', domain: '朔方' },
  { person: '墨衡', faction: '天工坊', region: '悬城', scene: '机巧阁', kind: '工坊', contact: '唐机', clue: '玉心铭文', item: '铜钥', trade: '机关', companion: '木鸢', art: '千机引', system: '千问GO', second: '唐机扣上门闩，桌上的木偶忽然用你的声音叫了一声师兄。', route: '密室栈桥', domain: '云岭' },
  { person: '厉烬', faction: '烬海囚营', region: '焚岛', scene: '沉牢', kind: '魔狱', contact: '阿隼', clue: '熔断的锁环', item: '玄铁残片', trade: '控火', companion: '烬蝶', art: '焚心录', system: '异火系统', second: '阿隼把一块冷铁塞进你手心，海床上浮出一行通往岸边的脚印。', route: '海床裂隙', domain: '炎狱' },
  { person: '顾星遥', faction: '司辰殿', region: '紫微垣', scene: '观星台', kind: '仙宫', contact: '白晷', clue: '星历缺页', item: '铜星盘', trade: '推演', companion: '星貂', art: '周天星诀', system: '千问GO', second: '白晷转过星盘，群星一齐移向北方。天幕下方垂着半张纸。', route: '北斗廊', domain: '中天' },
  { person: '温纸', faction: '百工坊', region: '灯市', scene: '纸铺', kind: '幽市', contact: '柳七', clue: '纸人眼墨', item: '狼毫笔', trade: '点睛', companion: '纸鹤', art: '绘魂篇', system: '黑伤魂系统', second: '柳七揭开纸人的衣襟，里面贴着一份指印尚新的典当文书。', route: '老当铺', domain: '阴山' },
  { person: '江溯', faction: '听潮楼', region: '归墟岸', scene: '望潮台', kind: '海崖', contact: '许澈', clue: '钟声余韵', item: '潮汐石', trade: '辨音', companion: '白羽鸥', art: '听澜诀', system: '千问GO', second: '许澈摊开海图，钟楼的位置被圈了十九次。最后一笔还带着水。', route: '古钟楼', domain: '南海' },
] as const

export const scenarioActions = ['查验线索', '询问在场人', '探入险处', '调息观望'] as const

export function resolveScene(index: number, action: number, dice: number) {
  const world = openingWorlds[index]
  const lead = [
    `你就近检查「${world.clue}」，沿着上面的旧痕找到了新的暗记。`,
    `${world.contact}避开旁人的视线，低声说自己曾在${world.route}见过同样的异象。`,
    `你循着${world.route}往里走，禁制在脚下亮起。退开时，你已看清它开启的顺序。`,
    `你收好「${world.item}」，在${world.scene}寻了处庇身之地调息。躁动的灵气渐渐平复。`,
  ][action]
  return dice >= 14 ? lead + '你记下了下一次试探的时机。' : lead
}
