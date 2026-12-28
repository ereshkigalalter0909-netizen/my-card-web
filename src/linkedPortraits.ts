import { canonical } from './codex.ts'

const cdn = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-2@'
const png = (file: string, revision = 'main') => cdn + revision + '/png/' + file + '.png'
const spiritPng = (path: string) => cdn + 'main/' + path + '.png'
const namedFiles = [
  'ChatGPT', '凰', '勿忘', '千问', '夜幽', '姬清舞', '姬皓月', '昙鸾菩萨',
  '曦瑶', '林清雪', '澹台烬瑶', '神斩', '素手医师', '莲隐师太',
  '伽璃·药罗剌', '冷若曦', '凝霜画', '博萨月', '卫阚骁', '夜千泷', '天玑子', '姬媚',
  '宇文瑶', '幽兰', '慕容月', '敖凝霜', '月咏', '楚清寒', '殷凫', '殷姤',
  '沈冰夷', '洛幽', '涂山玉', '涂山鸾', '涵妭', '温白皎', '温雨烟', '烛云',
  '熵梦', '玲涟', '璃月', '白令仪', '绯烟', '罗刹雪', '聆溪', '苍钺',
  '苏清晏', '莱丽塔妮·阿跌', '莲心', '薇薇', '裴清婉', '诺敏·阿勒坦', '赵桃嫣', '赵玄砚',
  '逅卿', '邱雨霞', '郑淼安', '银华', '阮心柔', '阮清秋', '阿芙佳朵',
  '赫烈勒图', '杨婵', '萧衍', '古月阴荒', '司命玄', '幽蘅', '梵楚',
]

// These forms can coexist in a scene, but share one codex entry.
const zhaoYan = {
  温婉生魂: spiritPng('lingjie/de6b7d27fa6d7608816cf516eb8e86ae'),
  麻木村魂: spiritPng('lingjie2/0652454ab0a69b7c8b0df5b06d0ad8b7'),
  滔天鬼煞: spiritPng('lingjie/87f827f1420d9bdd6bc0083894134577'),
}
const fixedPortraits = new Map(Object.entries(zhaoYan).map(([form, url]) => ['赵琰【' + form + '】', url]))

export function scenePortraitName(name: string) {
  return fixedPortraits.has(name.trim()) ? name.trim() : canonical(name)
}

// Only explicitly supplied art is shared with the codex. Scene overrides stay local.
export const linkedPortraits: ReadonlyMap<string, string> = new Map([
  ['月姬', 'https://img.cdn1.vip/i/6b205e3693eaa_1797283382.webp'],
  ...namedFiles.map(name => [name, png(name)] as const),
  ['柳飞絮', png('新柳飞絮')],
  ['天蝶', png('天碟')],
  ['张心慈', png('0ad0655943fba37de259ff2a486b3d9a')],
  ['降尘', png('27279ed5cda804518c67e0d1e662e348')],
  ['渊煞魔王', png('7b94e8a538611551c478bf464a7b704b')],
  ['张百辟', png('970674580838bdac925e26978c040f8b')],
  ['张夜麟', png('9ed1f764f1afe9173d570e1abd166f61')],
  ['张仇', png('bedad126c2a6d46586b16c2dfed2a263')],
  ['离恨', png('d4fb86a2f41324240abc440e39583319')],
  ['万骸老祖', png('2667a4b3834610116e73963c88eebf0a')],
  ['夜烬', png('cf4e08644313941fd153ddbe98e3699d')],
  ['王腾', png('fb40d249d40045b2ab5905ee9791440f')],
  ['梵天', png('82b8683f8e16f743434a774b3aaa5149')],
  ['叱骨', png('d3458fd7c88a17fe3e69ed878372da58')],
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
  ['惛飏圣祖', spiritPng('lingjie/295b4077a9e616e8196e57e9116aaf9d')],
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
  ['桑络', spiritPng('lingjie/fcd203ca2ab4fd55ab2a3684a40146b1')],
  ['赵灵泽', spiritPng('lingjie/fd4ef800c85b3904b01ac0a45c27b0dc')],
  ['赵曦月', spiritPng('lingjie/赵曦月')],
])

const alternatePortraits = new Map([
  ['降尘', [png('7394ee9dd12775032588c8e7fde61760')]],
  ['澹台烬瑶', [spiritPng('lingjie/fc24a0d8693e9172aab34e478b94560a')]],
  ['惛飏圣祖', [
    spiritPng('lingjie/3995387959035edd4322a64b9357b8f4'),
    spiritPng('lingjie/b4b2f2a84bd1927f51e00ad52e298859'),
  ]],
  ['赵琰', [zhaoYan.麻木村魂, zhaoYan.滔天鬼煞]],
])

export function portraitOptions(name: string) {
  const first = fixedPortraits.get(name) ?? linkedPortraits.get(name)
  return first ? [first, ...(alternatePortraits.get(name) ?? [])] : []
}

// One roll per character on page load. All views follow the same choice until reload.
export function createPortraitSelection(random = Math.random) {
  const indices = new Map<string, number>()
  for (const name of alternatePortraits.keys()) {
    indices.set(name, Math.floor(random() * portraitOptions(name).length))
  }
  const listeners = new Set<() => void>()
  return {
    current(name: string) {
      const index = indices.get(name)
      return index === undefined ? fixedPortraits.get(name) ?? linkedPortraits.get(name) : portraitOptions(name)[index]
    },
    next(name: string) {
      const index = indices.get(name)
      if (index === undefined) return
      indices.set(name, (index + 1) % portraitOptions(name).length)
      listeners.forEach(notify => notify())
    },
    subscribe(notify: () => void) {
      listeners.add(notify)
      return () => { listeners.delete(notify) }
    },
  }
}

const publicUrls = new Set([...linkedPortraits.keys()].flatMap(portraitOptions))
export function portraitOrigin(url: string) {
  if (publicUrls.has(url) && url.startsWith(cdn)) {
    return 'https://raw.githubusercontent.com/weiwei2222661/-2/' + url.slice(cdn.length)
  }
}
