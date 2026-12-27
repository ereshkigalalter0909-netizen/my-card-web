const cdn = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-2@'
const png = (file: string, revision = 'main') => cdn + revision + '/png/' + file + '.png'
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
])

const alternatePortraits = new Map([
  ['降尘', [png('7394ee9dd12775032588c8e7fde61760')]],
])

export function portraitOptions(name: string) {
  const first = linkedPortraits.get(name)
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
      return index === undefined ? linkedPortraits.get(name) : portraitOptions(name)[index]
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
