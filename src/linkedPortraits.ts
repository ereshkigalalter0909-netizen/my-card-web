import { canonical } from './codex.ts'
import { rows } from './catalog.ts'
import npcArt from './card/npc-art.json' with { type: 'json' }
import itemArt from './card/item-art.json' with { type: 'json' }
import type { ChatSession } from './sillytavern/chat'

const cdn = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-2@'
const png = (file: string, revision = 'main') => cdn + revision + '/png/' + file + '.png'
const spiritPng = (path: string, revision = 'main') => cdn + revision + '/' + path + '.png'
const namedFiles = [
  '凰', '千问', '夜幽', '姬清舞', '姬皓月', '昙鸾菩萨',
  '曦瑶', '林清雪', '神斩', '素手医师', '莲隐师太',
  '伽璃·药罗剌', '冷若曦', '凝霜画', '博萨月', '卫阚骁', '夜千泷', '天玑子', '姬媚',
  '宇文瑶', '幽兰', '慕容月', '敖凝霜', '月咏', '楚清寒', '殷凫', '殷姤',
  '沈冰夷', '洛幽', '涂山玉', '涂山鸾', '涵妭', '温白皎', '温雨烟', '烛云',
  '熵梦', '玲涟', '璃月', '白令仪', '绯烟', '聆溪', '苍钺',
  '苏清晏', '莱丽塔妮·阿跌', '莲心', '薇薇', '裴清婉', '诺敏·阿勒坦', '赵桃嫣', '赵玄砚',
  '逅卿', '邱雨霞', '郑淼安', '银华', '阮心柔', '阮清秋', '阿芙佳朵',
  '赫烈勒图', '幽蘅',
]

// These forms can coexist in a scene, but share one codex entry.
const zhaoYan = {
  温婉生魂: spiritPng('lingjie/de6b7d27fa6d7608816cf516eb8e86ae'),
  麻木村魂: spiritPng('lingjie2/0652454ab0a69b7c8b0df5b06d0ad8b7'),
  滔天鬼煞: spiritPng('lingjie/87f827f1420d9bdd6bc0083894134577'),
}
const fixedPortraits = new Map(Object.entries(zhaoYan).map(([form, url]) => ['赵琰【' + form + '】', url]))

const portraitAliases = new Map([
  ['阴罗宗太上长老', '阴罗宗长老'], ['阴罗宗主', '阴罗宗宗主'], ['嬴勾', '赢勾'],
  ['火凰圣女', '赵灵泽'], ['大裔', '大羿'], ['隋姓老者', '隋姓剑仙'],
])
export function scenePortraitName(name: string) {
  const key = name.trim()
  return fixedPortraits.has(key) ? key : portraitAliases.get(key) ?? canonical(key)
}

// Only explicitly supplied art is shared with the codex. Scene overrides stay local.
export const linkedPortraits: ReadonlyMap<string, string> = new Map([
  ['月姬', 'https://img.cdn1.vip/i/6b205e3693eaa_1797283382.webp'],
  ...namedFiles.map(name => [name, png(name)] as const),
  ['柳飞絮', png('新柳飞絮')],
  ['天蝶', png('天碟')],
  ['张心慈', png('0ad0655943fba37de259ff2a486b3d9a')],
  ['降尘', png('27279ed5cda804518c67e0d1e662e348')],
  ['万骸老祖', spiritPng('fnajiejiaose2/47415eabbc47f7f6240f24a0fce6caa0')],
  ['梵天', spiritPng('fnajiejiaose2/5027ef8cf5cf9e681494e5ff1dcc28fd')],
  ['夜烬', spiritPng('fnajiejiaose2/55dfd3354a7e9a9a1cfcf134bee5c5ad')],
  ['王腾', spiritPng('fnajiejiaose2/62eb98ac78a00cd44c62c6dccb77ef1f')],
  ['司命玄', spiritPng('fnajiejiaose2/8312d5252824dc48d1b4d8e5ea2fb976')],
  ['渊煞魔王', spiritPng('fnajiejiaose2/88044b93d2146c8ffb96ead77e3087e5')],
  ['张百辟', spiritPng('fnajiejiaose2/b518c74678a99d88a7a8e167d48439c6')],
  ['叱骨', spiritPng('fnajiejiaose2/ba71e15e964aab09efdfa0bfdbd1faf5')],
  ['梵楚', spiritPng('fnajiejiaose2/bed60a33d9ead23911e01fa63b620f37')],
  ['离恨', spiritPng('fnajiejiaose2/c875476207493c227826f9e6eaabe60b')],
  ['萧衍', spiritPng('fnajiejiaose2/f9cdf60dbcf428f1377246d354ac111c')],
  ['姬灵均', png('33d010f0ee92c50708d61f35b0a19fce')],
  // 阿芸-艾尼瓦尔.png contains only a line break. Use the original for both spellings.
  ['阿芸·艾尼瓦尔', png('5b7d083ceefae16bdecec4b2fea4a582')],
  ['幻花', png('5fe2e927741f8358c5a0e4af9cd1a6d5')],
  ['三月', png('7c96a28e981fdce8958a2d1659ca33b6')],
  ['浅间咲', png('浅间晓')],
  // The renamed file on main contains only a line break. Keep the original upload.
  ['托娅·阿勒坦', png('00e45138b21b1ae9193b919bdf06aa9f', '57c81dfbe4e4feb88678b1ff904b4f5a39e211b8')],
  ['赵琰', zhaoYan.温婉生魂],
  ['齐紫宁', spiritPng('lingjie/0cfd10d7c2cd27dcf7a81c7b0892d83c')],
  ['苗织雪', spiritPng('lingjie/12332e9a8375e8a9309d955f5ce042fc')],
  ['李慧珠', spiritPng('lingjie/14e08ce7b78bef55802b7b2761714fe8')],
  ['李素贞', spiritPng('lingjie/17fbf57cedddd2dcf6af6998add32613')],
  ['秦红绡', spiritPng('lingjie/206a258ca74edadd06d600a5ccbf9cf7')],
  ['芸生', spiritPng('lingjie/25a140a022a00095d70eeb8aaea7b76a')],
  ['惛飏圣祖', spiritPng('lingjie/b4b2f2a84bd1927f51e00ad52e298859')],
  ['云纤纤', spiritPng('lingjie/30905cf3528c762ad40c0cadad2bae91')],
  ['玄汐', spiritPng('lingjie/35ace7564bb72445a4e10cc2447af4a8')],
  ['泠澄心', spiritPng('lingjie/37c9fcc7d86b4fcbf32cc5aa7ab975f1')],
  ['天婵变', spiritPng('lingjie2/deebd81d1d23148afba091d775723549')],
  ['泠晚晴', spiritPng('lingjie2/fb820efed6ac9a413085822d9e7cb8ab')],
  ['叶白魁', spiritPng('lingjie/39e7132da3b99e8e6e6a57d97c5eb035')],
  ['西陵星璇', spiritPng('lingjie/487aeaa1429d1301e5747df87d98c3b2')],
  ['苏青檀', spiritPng('lingjie/48cbca7675bca8ef45ac1adccbf8bb6c')],
  ['陆燕池', spiritPng('lingjie/59cb820d247e011641314957fbdebd80')],
  ['白挽月', spiritPng('lingjie/5e1dd9bb96995c81210eec3329345e85')],
  ['青凝', spiritPng('lingjie2/df6b695479aef6d1672f5a32585a7db1')],
  ['饕雪', spiritPng('lingjie/6bd2bc3914887c42cfba775e72e1ce20')],
  ['轩辕梦凰', spiritPng('lingjie/7371421f7e8bf155e704ce8d634fee1f')],
  ['张婴灵', spiritPng('lingjie/74ad52c3f9d92e618f98b88b47e94a03')],
  ['虞拂衣', spiritPng('lingjie/7db479231d3b52524674b853dd6d9990')],
  ['洛溪月', spiritPng('lingjie/844a4f5fc6aa39c0ad6be69a94fa31e8')],
  ['李白狮', spiritPng('lingjie/84a7afb2df67dbc864137a518b9d4349')],
  ['商瑶瑟', spiritPng('lingjie/8f629abed615fc21149fbe19ca73e338')],
  ['玄枢', spiritPng('lingjie/9075dedc29f72063ae67c5d9b1380832')],
  ['素锦娘', spiritPng('lingjie/a45348b3a82db73718241f093a59e0db')],
  ['沧清漪', spiritPng('lingjie2/0b5ebea87480aa720cc3ac848e875753')],
  ['酥娘', spiritPng('lingjie/a6997c2c25ee455aca467724395f0e24')],
  ['羽玄机', spiritPng('lingjie/aa68669d368305ba0661eac0b20de76c')],
  ['湛疏影', spiritPng('lingjie/ac9ec16b096e06ec198836d6a783cfe0')],
  ['吞渊', spiritPng('lingjie/b120c6fee8ec74a49922d1095790e445')],
  ['明月照', spiritPng('lingjie/be52d02c28a26b8f3c444b3dd377e46b')],
  ['烛九歌', spiritPng('lingjie/c5b7383a0bbeb924529a5ae4dc73ac67')],
  ['傅寒星', spiritPng('lingjie/dd83717e1b9709fef8fd0f2b085818fb')],
  ['岑清商', spiritPng('lingjie2/92c6862376a367b5510df59f011bfcb7')],
  ['沧瑶光', spiritPng('lingjie/e83b289b967aa47545b7f54ba67a80cb')],
  ['洛璃', spiritPng('lingjie/e8def4cdbf8f2200a44f82d3b957e8ba')],
  ['岑晚歌', spiritPng('lingjie/ecd51be0fcbbecf3db8ba161c6153f41')],
  ['墨素璃', spiritPng('lingjie/ed43b908ded2cf9440491e6d087fffe9')],
  ['墨绯璃', spiritPng('lingjie2/0b1b7e96d6d57361dd0d2f4e499608f0')],
  ['张绾灵', spiritPng('lingjie2/0cf0d09ad9449f47252a86d664b294ed')],
  ['翎商音', spiritPng('lingjie/ef365081883b9f6a2c5351c5cb81a994')],
  ['夜翎', spiritPng('lingjie/f7aae9f8097edcb7552ebe2d7fbcb940')],
  ['澹台烬瑶', spiritPng('lingjie/fc24a0d8693e9172aab34e478b94560a')],
  ['桑络', spiritPng('lingjie/fcd203ca2ab4fd55ab2a3684a40146b1')],
  ['赵灵泽', '/portraits/zhao-lingze-36ddd8c0.png'],
  ['阿莱克托', spiritPng('lingjie3/9ebfcb0944ea9076a4ea6dd7c264fc24')],
  ['阿斯莫迪', spiritPng('lingjie3/e833ba825e9f68fcd8ab5d80a03a7239')],
  ['拜蒙', spiritPng('lingjie3/84a5e1fbda7d5da71cd0f51a99dec841')],
  ['贝千机', spiritPng('lingjie3/193415c27b7a9882dfcbe1a6f4a6395b')],
  ['赤溟', spiritPng('lingjie3/ff2318fb62174c6e7436ce4755020e11')],
  ['楚岑', spiritPng('lingjie3/40982853e01db3839c4212ce6bf2f9d8')],
  ['崔寒玉', spiritPng('fnajiejiaose2/552d861979e7982af2160525a10e6b83')],
  ['绯晏圣祖', spiritPng('lingjie3/407f86a4aa85b6f791efa2aeff1e1b89')],
  ['风万里', spiritPng('lingjie3/868a21c8df3c6ad92f129ee127ee05f3')],
  ['葛玄', spiritPng('lingjie3/21e40ae5db0b421da6fcbfdaf2227965')],
  ['古月阴荒', spiritPng('lingjie3/a5710efba51d374c7cbd0ae0150e2e83')],
  ['海无涯', spiritPng('lingjie3/4157f76e42fc062cb4b18129347d4de3')],
  ['旱魃', spiritPng('lingjie3/7e7ffa069c2dc601ffbd2aa1ca0a9300')],
  ['后卿', spiritPng('lingjie3/0b32dcee4006c296a443b2a72c73fc1e')],
  ['后土老祖', spiritPng('lingjie3/84b4c68076b4ec7be59bf86e2c4356ce')],
  ['霍惊雷', spiritPng('lingjie3/4d99720157bac5036dab76af187a263f')],
  ['姜无咎', spiritPng('lingjie3/c2d4e6034cde2afa3e0d328c0af2fc12')],
  ['将臣', spiritPng('lingjie3/e7e913eb3d055b06d0014253954ba3e9')],
  ['烬夜圣祖', spiritPng('lingjie3/345115640b83ae4f313263ed245ab868')],
  ['亢惊澜', spiritPng('lingjie3/42bc0f070f9d8d83c2a1d14a278fd425')],
  ['亢玄戈', spiritPng('lingjie3/f61a9e780d544a7693cf41618a2f60be')],
  ['鲲无极', spiritPng('lingjie3/0b1748c2ac7af17db2f768db5448f5a1')],
  ['澜戟', spiritPng('ljjsbc/2221e85b18eee5aa602644def9486a62')],
  ['雷荒', spiritPng('lingjie3/3b823f2e5a6b311e71d3f735216ca37d')],
  ['雷万鹤', spiritPng('lingjie3/ed2aa45c72e4d00f3d640d90b7b18b9c')],
  ['雷狱', spiritPng('lingjie3/cd7c7c2f7bb187fd0d1355ee1f95ff02')],
  ['李化玉', spiritPng('lingjie3/5e821f8aa27c52ecef219460b9b4241f')],
  ['李穆魁', spiritPng('lingjie3/e31857f5d496f07e665be467ef3e2ded')],
  ['厉桀', spiritPng('lingjie3/30d1daae123f822757225259044ba028')],
  ['林微月', spiritPng('lingjie3/91eacb00-77d6-40cd-91f8-921e3d7ae865')],
  ['凌风', spiritPng('ljjsbc/63bc1f8870c7c88d33c5979104a01600')],
  ['柳白衣', spiritPng('lingjie3/f1b370e84a26c055588d955d89f0876e')],
  ['柳如龙', spiritPng('lingjie3/af357d9fffe63573228700465a286f30')],
  ['陆沉霜', spiritPng('lingjie3/d5295da6f580992fc973fb05c2feec9b')],
  ['陆飞鸿', spiritPng('lingjie3/5e712044a0deee527d27deb4494e765c')],
  ['陆云飞', spiritPng('lingjie3/7965a1e3404e40d0fcad7f6cf41d254f')],
  ['罗刹雪', spiritPng('fnajiejiaose2/21ab530d8c9de1d3690c0fd3ed18a2d3')],
  ['梦涵', spiritPng('ljjsbc/Q%40SOZX]SK5(M_RR~VH8%609GY')],
  ['梦逍遥', spiritPng('lingjie3/65faa595ce3e9e71c84136c2ac8827ac')],
  ['魔渊分身黑伤', spiritPng('lingjie3/0b420eab132728046d2cb07822333103')],
  ['魔渊分身人屠', spiritPng('lingjie3/98c95de37217987c1d73d7c202c8b5b4')],
  ['魔渊分身血涡', spiritPng('lingjie3/a76da74aa14cc05cc3b30cd9b2817dbd')],
  ['墨盖拉', spiritPng('lingjie3/c8d1ad30b628446dac4a774c38879373')],
  ['墨徒驷', spiritPng('lingjie3/33fff00c49998ae132ca4b3d1d9eec57')],
  ['墨枭', spiritPng('lingjie3/67239692011b5314ea677656eb045efa')],
  ['墨幽乾', spiritPng('lingjie3/6397c53c5afdd127f99f1956c0d5e177')],
  ['墨余晖', spiritPng('lingjie3/ab0c92b5cadb724f966b23074e100b87')],
  ['木长青', spiritPng('lingjie3/e5e531f2e7a635960282f084abd3c8e8')],
  ['啮骨', spiritPng('lingjie3/b16405e91ea9363873e5abff713cbdaa')],
  ['齐道衡', spiritPng('ljjsbc/162e44b0f7fb3ea4a13fa2de8fdb9a71')],
  ['秦逐风', spiritPng('lingjie3/7f13bf3be70e3a219a669938f2dcd4c2')],
  ['擎怒', spiritPng('lingjie3/e6f96c800ccfe3cff431b73b97e2caf8')],
  ['擎天', spiritPng('lingjie3/7f0a44d8993b5d68a84ecb5051d95c6d')],
  ['申屠狰', spiritPng('lingjie3/21b5d99a4b104c1abf880f145c86821e')],
  ['噬苍', spiritPng('lingjie3/4c8f09f88c79d7e3680c4b29e1312952')],
  ['宋念卿', spiritPng('lingjie3/579c18de9e32f393885b428a37298308')],
  ['饕横', spiritPng('lingjie3/01ec240394610c5f87498cf6f62171fa')],
  ['饕煞', spiritPng('lingjie3/1f9c5a3f8f441a93ba5ad0c1f85d97e4')],
  ['提西福涅', spiritPng('ljjsbc/94a17f05b7316c9cf637fb1cc9e41b66')],
  ['铁鳞', spiritPng('lingjie3/11bc532740aa0277ef471f38f920b605')],
  ['屠沧', spiritPng('lingjie3/3c3a68137128455e445048640db2fcfa')],
  ['吴算子', spiritPng('fnajiejiaose2/[Q)R4IZ1S%60H1V%601S3XY~0H2')],
  ['勿忘', spiritPng('fnajiejiaose2/277ef1a5175cedc52354af5fb261dc5b')],
  ['谢折风', spiritPng('lingjie3/3e78bfc553dbe4ca20325115e75f76ba')],
  ['刑骨', spiritPng('lingjie3/fba6fc0963fe9667220278f83a0f1977')],
  ['轩辕珩天', spiritPng('lingjie3/81ac61c707d491012cab3f8ac82583d2')],
  ['轩辕苦竹', spiritPng('lingjie3/f8a886193f855578bd3fcaa4d499fc09')],
  ['轩辕文渊', spiritPng('lingjie3/25defe878056642d11ad2bd7a826a1e4')],
  ['玄沧老祖', spiritPng('lingjie3/280eb3c1777f30865cfe7a1134f6fa9d')],
  ['玄晦', spiritPng('lingjie3/4b1e351467f93e3a318f57d370dbb94e')],
  ['玄甲', spiritPng('lingjie3/7dd331c71af1f160cb2c37fe89bb6e06')],
  ['玄溟', spiritPng('lingjie3/69496a764eba8acff2671d5631ce1614')],
  ['玄荼老祖', spiritPng('lingjie3/65eb24f871bc4e78567272130fb65b51')],
  ['燕北冥', spiritPng('lingjie3/ce991531d253578bbe74252d94568d0b')],
  ['杨婵', spiritPng('lingjie3/4d7487d6cc1793d8ea1015c1deca0ce5')],
  ['杨清源', spiritPng('lingjie3/80674f8ca215ac6e5b0e9fd9c36f0a46')],
  ['姚清', spiritPng('lingjie3/ef562ca370b49bd9ada4410e522f8a2a')],
  ['叶非凡', spiritPng('lingjie3/4d907da7078ac12f5943ce3bd5e09f71')],
  ['叶擎天', spiritPng('lingjie3/62df34d70c6408f198a359859168e1b6')],
  ['阴罗宗长老', spiritPng('lingjie3/83ccdbafbc72562c91ce782a180ffc0e')],
  ['阴罗宗宗主', spiritPng('lingjie3/ce4a9f7430d0011948b24c0985368e54')],
  ['殷长风', spiritPng('ljjsbc/70a0713e22678dd5d48532a4a5f50059')],
  ['赢勾', spiritPng('lingjie3/6b5163a49b2e4f5c8e3ff94a9519dc17')],
  ['幽怜', spiritPng('lingjie3/fc90e11f6c30dcb8b63b23722d87df4a')],
  ['俞玄霜', spiritPng('lingjie3/51a465c83dea285c7c97105c03edc7ed')],
  ['羽洛', spiritPng('fnajiejiaose2/4118dc4df49ea3173913e00637010db7')],
  ['郁阊老祖', spiritPng('lingjie3/2cc8fdfa1b8ea5b1910f2f0a1fab65cd')],
  ['袁天罡', spiritPng('lingjie3/41fb2256dbc6336c438dcbcfe14abab3', '07b018cd06b34e8ea9fc399aacc541549c179130')],
  ['张赤阳', spiritPng('lingjie3/c39e16a0bddb71fa2605ba050674d5c5')],
  ['张仇', spiritPng('lingjie3/d357a9d5d21bd114bf1ca7157b8b4c24')],
  ['张鬼敕', spiritPng('lingjie3/ce3e5888196c2f8de54f5a8715bed5c3')],
  ['张九真', spiritPng('lingjie3/72538d126e1f766de5daefb74974e302')],
  ['张鸣霆', spiritPng('lingjie3/ca1f11673ff8b07f324730f3e66579d2')],
  ['张天衢', spiritPng('lingjie3/1c0ffb6f533294665c60ca1f76f63589')],
  ['张霄云', spiritPng('lingjie3/3d9b29c6e88c6e74dd980c08a0460b5a')],
  ['张玄宸', spiritPng('lingjie3/d12a6710c69cb810fa52a54f8beb51c9')],
  ['张夜麟', spiritPng('lingjie3/dcb9681f4c64026051f81d706abe2a8b')],
  ['张昭钺', spiritPng('lingjie3/56e48ba110707dbcba3287ebdf40b654')],
  ['张镇岳', spiritPng('lingjie3/6988d7d227ddc57180e74ad2e5cc5db0')],
  ['赵焚天', spiritPng('lingjie3/beb42bd97ba2779e9367ae69b15ba050')],
  ['赵冥', spiritPng('lingjie3/b54de7f25b629198f16ef0828575c5ae')],
  ['赵炎陵', spiritPng('ljjsbc/e84a5c413cb3e2cef6e0d103d1cb98b9')],
  ['烛寂渊', spiritPng('fnajiejiaose2/J7Y72N5]1A8AH3[2PA[]6ZY')],
  ['烛玄夜', spiritPng('lingjie3/07b9e5885365947e57af9a572d1cbfcf')],
  ['庄疏狂', spiritPng('lingjie3/275b82abce24d5187750b11062633af4')],
  ['卓青崖', spiritPng('lingjie3/62c0dc24990ebe59d131d7773f0e7111')],
  ['李伯阳', spiritPng('xianjiejiaose/f105311e07d5528564986a28a53fca70')],
  ['玄枢真人', spiritPng('xianjiejiaose/dfce1084df9b51db2ad10eac6ff20be6')],
  ['瑶光真人', spiritPng('xianjiejiaose/bf5eb5c5cc5416ec78698b0dd5fead6a')],
  ['开阳真人', spiritPng('xianjiejiaose/eb7639f75d217696a5958423d9680794')],
  ['玉衡真人', spiritPng('xianjiejiaose/e9f13a3bce53f60e18550f60eddc71e0')],
  ['天权真人', spiritPng('xianjiejiaose/9683330a2e6b3a8c48b3fdcc0d8cfbb4')],
  ['天玑真人', spiritPng('xianjiejiaose/0d77aef189c2b79bf5c18e277eed51c2')],
  ['天枢真人', spiritPng('xianjiejiaose/[XV7D]7L[~M6K5G0IRJ)8W6')],
  ['龙公', spiritPng('xianjiejiaose/895a3136830c083622e96911f2c836a5')],
  ['星宿仙尊', spiritPng('xianjiejiaose/68a3fcd3e339c9e7f29e24f0568790ff')],
  ['明皓仙子', spiritPng('xianjiejiaose/dc825be794c59487a787c8ec40e85405')],
  ['毓秀仙子', spiritPng('xianjiejiaose/17192ed9a42033752d9453b0698625b8')],
  ['丰雅仙子', spiritPng('xianjiejiaose/7d652b8d21c75e86648185294eaa33ab')],
  ['胡天语', spiritPng('xianjiejiaose/78d5aeae84148cbff99092ecff7faa94')],
  ['吴子胥', spiritPng('xianjiejiaose/ef91a92c3c1775c797f4be084e2efbca')],
  ['顾清霜', spiritPng('xianjiejiaose/0540db27a72eb778e6b788941752f83d')],
  ['隋姓剑仙', spiritPng('xianjiejiaose/628cb34760cf9ab9a293eb0cfd81fa51')],
  ['晏素心', spiritPng('xianjiejiaose/44e5846cbc03382f2cd39194a551e2a0')],
  ['颜天婵', spiritPng('xianjiejiaose/c23b49832f302f388ad1416008ca6c93')],
  ['幽魂魔尊', spiritPng('xianjiejiaose/74b8c5b00d2ed2a96402e6b79c28569c')],
  ['羿灼华', spiritPng('xianjiejiaose/f65c697bc8a23618b1b8da6121cc85e2')],
  ['宸昭元皇', spiritPng('xianjiejiaose/e13e4b0972b7e5a6d13b1997e4cf0622')],
  ['月后', spiritPng('xianjiejiaose/bcb09279c50a6b714a719196fac6f300')],
  ['大羿', spiritPng('xianjiejiaose/5be3b7984ff343cb432a8e2344c599cf')],
  ['羿幽华', spiritPng('xianjiejiaose/fddd3b1db25819d294b5b98e8f13bfba')],
  ['邵神韵', spiritPng('xianjiejiaose/7acd754aa65b8678f51dacd46badfc33')],
  ['真武残念', spiritPng('xianjiejiaose/ec1d8f48bdf0c9dec0052853322ece65')],
  ['轩辕凛', spiritPng('xianjiejiaose/1e2802390353f506c78bd837ac48df87')],
  ['应龙', spiritPng('xianjiejiaose/6e6828f24fd1a3770b7c91c6517caa13')],
  ['墨菲斯托', spiritPng('xianjiejiaose/20bdc6e813ee73bf13fa50ba700f3905')],
  ['埃癸恩', spiritPng('xianjiejiaose/26f2057a05590aaf18d07f0c58707197')],
  ['欧里恩斯', spiritPng('xianjiejiaose/379ebc0ae4699e902b64916e97d8ce87')],
  ['斯瑞格斯', spiritPng('xianjiejiaose/6e09670c9030b9eed319cba177ca8ac5')],
  ['亚迈蒙', spiritPng('xianjiejiaose/a77da997b35f7aca06b895254f7369a6')],
  ['ChatGPT', spiritPng('xianjiejiaose/3ddfd1ba77faaedaf00b7fc8fada3781')],
  ['赵曦月', spiritPng('fanjiejiaosebuc1/35ea6473a8f20a289a636694bee626c3')],
])

const alternatePortraits = new Map([
  ['墨徒驷', [spiritPng('lingjie3/d4b9871403bf40498d1ae637374c3e68')]],
  ['墨幽乾', [spiritPng('lingjie3/ddf0cc1599cd88cb9c8612c15370fe3e')]],
  ['墨余晖', [spiritPng('lingjie3/e58d29c4d599d63c7b3ab44ef6b4e0d4')]],
  ['烬夜圣祖', [spiritPng('lingjie3/909ff4c3ffee9bc189c88784357e70ea')]],
  ['梦涵', [spiritPng('lingjie3/43476e86ce9501ac37953e2ee966373c')]],
  ['降尘', [png('7394ee9dd12775032588c8e7fde61760')]],
  ['赵琰', [zhaoYan.麻木村魂, zhaoYan.滔天鬼煞]],
  ['星宿仙尊', [spiritPng('xianjiejiaose/7b1be8504b0df3d7f1373df35d0c7202')]],
  ['顾清霜', [spiritPng('xianjiejiaose/0d63458f91cb89f76d6f7ccaca3e8427'), spiritPng('xianjiejiaose/GUY[)BKB%7D[OOC9FR%60SNYFJ5')]],
  ['ChatGPT', [spiritPng('xianjiejiaose/cf9bea4fee45882a7b8c891b1bf1b979')]],
  ['赵曦月', [spiritPng('fanjiejiaosebuc1/36bc0c3eca0bb88a605a3a0a022bfe3f')]],
])

const affinityPortraits = new Set(['烬夜圣祖', '梦涵'])

// Use the current branch's latest panel, never the lifetime peak for story unlocks.
export function portraitAffinities(chat: ChatSession) {
  const values = new Map<string, number>()
  const { cardData, state } = chat.variables
  for (const source of [cardData?.在场人物 ?? state.在场人物, cardData?.角色面板 ?? state.角色面板]) {
    for (const {name, data} of rows(source)) {
      const key = canonical(name)
      if (!affinityPortraits.has(key)) continue
      const score = data.好感度
      if (typeof score !== 'number' && !(typeof score === 'string' && score.trim())) continue
      if (Number.isFinite(Number(score))) values.set(key, Number(score))
    }
  }
  for (const {name, floor} of chat.codex ?? []) {
    if (!affinityPortraits.has(name) || values.has(name) || floor === undefined) continue
    const panel = chat.messages[floor]?.variablesAfter.state.角色面板.find(p => canonical(p.姓名) === name)
    if (panel) values.set(name, panel.好感度)
  }
  return values
}

export function portraitOptions(name: string, affinity = 0) {
  const first = fixedPortraits.get(name) ?? linkedPortraits.get(name)
  if (!first) return []
  const extras = alternatePortraits.get(name) ?? []
  if (affinityPortraits.has(name)) {
    if (!(affinity >= 80)) return [first]
    return name === '梦涵' ? [...extras] : [...extras, first]
  }
  return [first, ...extras]
}

// The 40K sets start on the primary art. Affinity sets follow the current save.
export function createPortraitSelection(random = Math.random) {
  const indices = new Map<string, number>()
  for (const name of ['降尘', '赵琰', '顾清霜', '星宿仙尊', 'ChatGPT', '赵曦月']) {
    const count = portraitOptions(name).length
    indices.set(name, Math.floor(random() * count))
  }
  const listeners = new Set<() => void>()
  return {
    current(name: string, affinity = 0) {
      const options = portraitOptions(name, affinity)
      return options[indices.get(name) ?? 0] ?? options[0]
    },
    next(name: string, affinity = 0) {
      const count = portraitOptions(name, affinity).length
      if (count < 2) return
      indices.set(name, ((indices.get(name) ?? 0) + 1) % count)
      listeners.forEach(notify => notify())
    },
    clearLocked(affinities: ReadonlyMap<string, number>) {
      for (const name of affinityPortraits) {
        if (portraitOptions(name, affinities.get(name)).length < 2) indices.delete(name)
      }
    },
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => { listeners.delete(notify) }
    },
  }
}

const npcCdn = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-1@main/npc/'
export const npcArtUrl = (file: string) => npcCdn + file + '.png'
const npcUrls = new Set(Object.values(npcArt).flatMap(group => Object.values(group).flat().map(npcArtUrl)))
const publicUrls = new Set([...linkedPortraits.values(), ...[...alternatePortraits.values()].flat()])
const itemUrls = new Set(Object.values(itemArt).filter(Boolean))
export function isLinkedPortrait(url: string) {
  return publicUrls.has(url) || npcUrls.has(url)
}
export function portraitOrigin(url: string) {
  if (publicUrls.has(url) && url.startsWith('/portraits/')) return url
  if (npcUrls.has(url)) return 'https://raw.githubusercontent.com/weiwei2222661/-1/main/npc/' + url.slice(npcCdn.length)
  if ((publicUrls.has(url) || itemUrls.has(url)) && url.startsWith(cdn)) {
    return 'https://raw.githubusercontent.com/weiwei2222661/-2/' + url.slice(cdn.length)
  }
}
