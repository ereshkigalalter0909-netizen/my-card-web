const cdn = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-2@'
const png = (file: string, revision = 'main') => cdn + revision + '/png/' + file + '.png'
const namedFiles = [
  'ChatGPT', '凰', '勿忘', '千问', '夜幽', '姬清舞', '姬皓月', '昙鸾菩萨',
  '曦瑶', '林清雪', '柳飞絮', '澹台烬瑶', '神斩', '素手医师', '莲隐师太',
  '伽璃·药罗剌', '冷若曦', '凝霜画', '博萨月', '卫阚骁', '夜千泷', '天玑子', '姬媚',
  '宇文瑶', '幽兰', '慕容月', '敖凝霜', '月咏', '楚清寒', '殷凫', '殷姤',
  '沈冰夷', '洛幽', '涂山玉', '涂山鸾', '涵妭', '温白皎', '温雨烟', '烛云',
  '熵梦', '玲涟', '璃月', '白令仪', '绯烟', '罗刹雪', '聆溪', '苍钺',
  '苏清晏', '莱丽塔妮·阿跌', '莲心', '薇薇', '裴清婉', '诺敏·阿勒坦', '赵桃嫣', '赵玄砚',
  '逅卿', '邱雨霞', '郑淼安', '银华', '阮心柔', '阮清秋', '阿芙佳朵',
]

// Only explicitly supplied art is shared with the codex. Scene overrides stay local.
export const linkedPortraits: ReadonlyMap<string, string> = new Map([
  ['月姬', 'https://img.cdn1.vip/i/6b205e3693eaa_1797283382.webp'],
  ...namedFiles.map(name => [name, png(name)] as const),
  ['天蝶', png('281415e5e8c6e2f98605f1186af78717')],
  ['姬灵均', png('33d010f0ee92c50708d61f35b0a19fce')],
  // 阿芸-艾尼瓦尔.png contains only a line break. Use the original for both spellings.
  ['阿芸·艾尼瓦尔', png('5b7d083ceefae16bdecec4b2fea4a582')],
  ['幻花', png('5fe2e927741f8358c5a0e4af9cd1a6d5')],
  ['三月', png('7c96a28e981fdce8958a2d1659ca33b6')],
  ['浅间咲', png('浅间晓')],
  // The renamed file on main contains only a line break. Keep the original upload.
  ['托娅·阿勒坦', png('00e45138b21b1ae9193b919bdf06aa9f', '57c81dfbe4e4feb88678b1ff904b4f5a39e211b8')],
])

const publicUrls = new Set(linkedPortraits.values())
export function portraitOrigin(url: string) {
  if (publicUrls.has(url) && url.startsWith(cdn)) {
    return 'https://raw.githubusercontent.com/weiwei2222661/-2/' + url.slice(cdn.length)
  }
}
