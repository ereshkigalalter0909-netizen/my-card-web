import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { canonical, ensureCodex, mortalRoster, spiritRoster, demonRoster, rosterForRealm } from '../src/codex.ts'
import { createPortraitSelection, linkedPortraits, portraitAffinities, portraitOptions, portraitOrigin, scenePortraitName } from '../src/linkedPortraits.ts'
import { loadPortrait, preloadPortraits } from '../src/portraitCache.ts'
import { collectionList, itemKey, medicineType } from '../src/catalog.ts'
import itemArt from '../src/card/item-art.json' with { type: 'json' }

const art = [...linkedPortraits].filter(([name]) => name !== '月姬')
const urls = art.map(([, url]) => url)
const image = () => new Response(new Uint8Array(128), { headers: { 'Content-Type': 'image/png' } })

test('hosted originals cover all four realms, scene-only roles and beasts', () => {
  assert.equal(art.length, 270)
  const all = art.flatMap(([name]) => [...new Set([...portraitOptions(name), ...portraitOptions(name, 80)])])
  assert.equal(all.length, 283)
  assert.equal(new Set(all).size, all.length)
  for (const url of all) {
    if (url === linkedPortraits.get('赵灵泽')) continue
    assert.equal(new URL(url).origin, 'https://fastly.jsdelivr.net')
    assert.equal(new URL(portraitOrigin(url)).origin, 'https://raw.githubusercontent.com')
  }
  const coverage = roster => roster.filter(p => art.some(([name]) => name === p.name))
  assert.equal(coverage(mortalRoster).length, 88)
  assert.equal(coverage(spiritRoster).length, 134)
  assert.equal(coverage(demonRoster).length, 14)
  const immortalRoster = rosterForRealm('仙界')
  assert.equal(coverage(immortalRoster).length, 28)
  const roster = [...mortalRoster, ...spiritRoster, ...demonRoster, ...immortalRoster]
  assert.deepEqual(new Set(art.filter(([name]) => !roster.some(p => p.name === name)).map(([n]) => n)),
    new Set(['殷凫', '旱魃', '后卿', '将臣', '阴罗宗长老', '阴罗宗宗主', '赢勾', '应龙']))
  assert.equal(canonical('新月姬'), '月姬')
  assert.equal(canonical('阿芸-艾尼瓦尔'), '阿芸·艾尼瓦尔')
  assert.doesNotMatch(linkedPortraits.get(canonical('托娅')), /@main/)
})

test('赵灵泽图鉴与火凰圣女在场立绘只使用新版原图', () => {
  const url = '/portraits/zhao-lingze-36ddd8c0.png'
  assert.equal(portraitOrigin(url), undefined) // native image with the site session
  assert.equal(linkedPortraits.get('赵灵泽'), url)
  for (const name of ['赵灵泽','火凰圣女']) {
    assert.deepEqual(portraitOptions(scenePortraitName(name)), [url])
  }
  const png = readFileSync(new URL('../public' + url, import.meta.url))
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [832, 1216])
})

test('仙界批次的 41 张立绘归入已有图鉴，别称和相近名字各自取图', () => {
  const names = art.flatMap(([name]) => portraitOptions(name)
    .filter(url => /\/(xianjiejiaose|fanjiejiaosebuc1)\//.test(url)).map(() => name))
  assert.equal(names.length, 41)
  assert.equal(new Set(names).size, 36)
  for (const [alias, name] of Object.entries({
    大裔:'大羿', 隋姓老者:'隋姓剑仙', 玄阳真人:'李伯阳', 陨星圣祖:'斯瑞格斯',
    GPT:'ChatGPT', 小白龙:'ChatGPT', 人皇:'宸昭元皇',
  })) {
    assert.equal(scenePortraitName(alias), name)
    assert.ok(names.includes(name))
  }
  assert.ok(collectionList([], '仙界', '灵兽').some(item => item.name === '应龙'))
  assert.match(linkedPortraits.get('应龙'), /6e6828f24fd1a3770b7c91c6517caa13\.png$/)
  assert.notEqual(linkedPortraits.get('玄枢真人'), linkedPortraits.get('玄枢'))
  assert.notEqual(linkedPortraits.get('天玑真人'), linkedPortraits.get('天玑子'))
  assert.ok(linkedPortraits.get('天枢真人').endsWith('/[XV7D]7L[~M6K5G0IRJ)8W6.png'))
  assert.ok(portraitOrigin(portraitOptions('顾清霜')[2]).endsWith('/GUY[)BKB%7D[OOC9FR%60SNYFJ5.png'))
})

test('GPT 和小白龙只预载与轮换本次两张新图', () => {
  for (const name of ['GPT', 'ChatGPT', '小白龙']) {
    assert.deepEqual(portraitOptions(scenePortraitName(name)).map(url => url.split('/').at(-1)), [
      '3ddfd1ba77faaedaf00b7fc8fada3781.png',
      'cf9bea4fee45882a7b8c891b1bf1b979.png',
    ])
  }
})

test('赵曦月只预载与轮换本次两张新图', () => {
  assert.deepEqual(portraitOptions(scenePortraitName('赵曦月')).map(url => url.split('/').at(-1)), [
    '35ea6473a8f20a289a636694bee626c3.png',
    '36bc0c3eca0bb88a605a3a0a022bfe3f.png',
  ])
})

test('同一角色默认从新图随机选一张，可以手动轮换全部立绘', () => {
  for (const [name, count] of [
    ['顾清霜', 3], ['星宿仙尊', 2], ['ChatGPT', 2], ['赵曦月', 2],
  ]) {
    const options = portraitOptions(name)
    assert.equal(options.length, count)
    for (let i = 0; i < count; i++) {
      const session = createPortraitSelection(() => (i + 0.99) / count)
      assert.equal(session.current(name), options[i])
    }
    const session = createPortraitSelection(() => 0)
    for (const url of options) {
      assert.equal(session.current(name), url)
      session.next(name)
    }
    assert.equal(session.current(name), options[0])
  }
})

test('馋影、姜雪柔和饕雪在图鉴与在场面板共用一张图床立绘', () => {
  for (const name of ['馋影','姜雪柔','饕雪']) {
    assert.equal(scenePortraitName(name),'饕雪')
    assert.deepEqual(portraitOptions(canonical(name)),[linkedPortraits.get('饕雪')])
  }
  assert.match(linkedPortraits.get('饕雪'),/6bd2bc3914887c42cfba775e72e1ce20\.png$/)
})

test('lingjie and lingjie2 resolve to 49 images for 47 existing characters', () => {
  const batch = art.flatMap(([name]) => portraitOptions(name)
    .filter(url => /\/lingjie2?\//.test(url)).map(url => ({ name, url })))
  assert.equal(batch.length, 49)
  assert.equal(new Set(batch.map(row => row.name)).size, 47)
  for (const {name, url} of batch) {
    assert.equal(canonical(name), name)
    assert.match(url, /@main\/lingjie2?\/[a-f0-9]{32}\.png$/)
  }
  for (const [alias, file] of Object.entries({
    红绡夫人: '206a258ca74edadd06d600a5ccbf9cf7',
    洛璃: 'e8def4cdbf8f2200a44f82d3b957e8ba',
    寒魄女妖: '5e1dd9bb96995c81210eec3329345e85',
    白挽: '5e1dd9bb96995c81210eec3329345e85',
    天蝉变: 'deebd81d1d23148afba091d775723549',
    新苏青檀: '48cbca7675bca8ef45ac1adccbf8bb6c',
  })) assert.equal(linkedPortraits.get(scenePortraitName(alias))?.split('/').at(-1), file + '.png')
})

test('澹台烬瑶 and 惛飏圣祖 only load the selected portrait, including through aliases', () => {
  const session = createPortraitSelection(() => 0.99)
  for (const [name, alias, file] of [
    ['澹台烬瑶', '澹台烬瑶', 'fc24a0d8693e9172aab34e478b94560a'],
    ['惛飏圣祖', '幻梦圣祖', 'b4b2f2a84bd1927f51e00ad52e298859'],
  ]) {
    const url = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-2@main/lingjie/' + file + '.png'
    assert.deepEqual(portraitOptions(name), [url])
    assert.equal(session.current(scenePortraitName(alias)), url)
    session.next(name)
    assert.equal(session.current(name), url)
  }
})

test('赵琰 cycles through all three portraits when no form is specified', () => {
  const options = portraitOptions('赵琰')
  const session = createPortraitSelection(() => 0.99)
  assert.equal(session.current('赵琰'), options.at(-1))
  for (const url of options) {
    session.next('赵琰')
    assert.equal(session.current('赵琰'), url)
  }
})

test('explicit 赵琰 forms retain their own art but unlock one biography', () => {
  const names = ['赵琰【温婉生魂】', '赵琰【麻木村魂】', '赵琰【滔天鬼煞】']
  const session = createPortraitSelection(() => 0)
  const options = portraitOptions('赵琰')
  assert.deepEqual(options.map(url => url.split('/').at(-1)), [
    'de6b7d27fa6d7608816cf516eb8e86ae.png', '0652454ab0a69b7c8b0df5b06d0ad8b7.png', '87f827f1420d9bdd6bc0083894134577.png',
  ])
  for (const [i, name] of names.entries()) {
    const key = scenePortraitName(name)
    assert.equal(canonical(name), '赵琰')
    assert.deepEqual(portraitOptions(key), [options[i]])
    session.next('赵琰')
    assert.equal(session.current(key), options[i])
  }
  const variables = { state: { 世界定位: { 当前界域: '灵界', 当前场景: '栖桃村' },
    在场人物: names.map(姓名 => ({ 姓名 })), 角色面板: [], 灵兽面板: [] } }
  const chat = ensureCodex({ variables, messages: [{ variablesAfter: variables }] })
  assert.deepEqual(chat.codex.map(row => row.name), ['赵琰'])
})

test('new portraits resolve to the supplied originals and keep the working versions of broken links', () => {
  const file = name => linkedPortraits.get(canonical(name))?.split('/').at(-1)
  assert.equal(file('天蝶'), '天碟.png')
  assert.equal(file('天碟'), file('天蝶'))
  assert.equal(file('柳飞絮'), '新柳飞絮.png')
  for (const name of ['天蝶', '柳飞絮', '新柳飞絮']) {
    assert.deepEqual(portraitOptions(canonical(name)), [linkedPortraits.get(canonical(name))])
  }
  assert.equal(file('张百辟'), 'b518c74678a99d88a7a8e167d48439c6.png')
  assert.equal(file('梵天'), '5027ef8cf5cf9e681494e5ff1dcc28fd.png')
  assert.equal(canonical('婵儿'), '杨婵')
  assert.equal(file('新司命玄'), '8312d5252824dc48d1b4d8e5ea2fb976.png')
  for (const name of ['万骸老祖','梵天','夜烬','王腾','司命玄','渊煞魔王','张百辟','叱骨','梵楚','离恨','萧衍','罗刹雪']) {
    assert.equal(portraitOptions(name).length, 1)
    assert.match(linkedPortraits.get(name), /\/fnajiejiaose2\//)
  }
  assert.doesNotMatch(linkedPortraits.get('袁天罡'), /@main/)
  for (const alias of ['阴罗宗主','阴罗宗太上长老','嬴勾']) assert.ok(linkedPortraits.has(scenePortraitName(alias)))
  assert.equal(file('姬灵均'), '33d010f0ee92c50708d61f35b0a19fce.png')
  assert.equal(file('阿芸-艾尼瓦尔'), '5b7d083ceefae16bdecec4b2fea4a582.png')
  for (const name of ['凰', '千问', '夜幽', '姬清舞', '姬皓月', '昙鸾菩萨',
    '曦瑶', '林清雪', '神斩', '素手医师', '莲隐师太', '烛云', '聆溪', '逅卿']) {
    assert.equal(file(name), name + '.png')
  }
  for (const [alias, name] of Object.entries({ 新柳飞絮: '柳飞絮', 新勿忘: '勿忘', 灵儿: '勿忘',
    小白龙: 'ChatGPT', 千问大小姐: '千问', 昙鸾: '昙鸾菩萨', 莲隐: '莲隐师太' })) {
    assert.equal(file(alias), file(name))
  }
})

test('撤下的三张旧图不会从角色别名、切换或本地缓存重新加载', async t => {
  const { stored, calls } = mockBrowser(t)
  const session = createPortraitSelection()
  for (const label of ['古月阴荒', '杨婵', '婵儿', '罗刹雪']) {
    const name = scenePortraitName(label)
    assert.ok(mortalRoster.some(p => p.name === name))
    const old = 'https://fastly.jsdelivr.net/gh/weiwei2222661/-2@main/png/' + name + '.png'
    stored.set(old, new Response('old', { headers: { 'x-saved-at': String(Date.now()) } }))
    const file = { 古月阴荒: 'a5710efba51d374c7cbd0ae0150e2e83', 杨婵: '4d7487d6cc1793d8ea1015c1deca0ce5', 罗刹雪: '21ab530d8c9de1d3690c0fd3ed18a2d3' }[name]
    assert.deepEqual(portraitOptions(name).map(url => url.split('/').at(-1)), [file + '.png'])
    session.next(name)
    assert.equal(session.current(name), linkedPortraits.get(name))
    assert.equal(await loadPortrait(old), undefined)
  }
  assert.equal(calls.length, 0)
})

test('三套 40K 立绘默认显示机甲，可以手动往返切换', () => {
  const session = createPortraitSelection(() => 0.99)
  for (const [name, file] of Object.entries({
    墨徒驷: '33fff00c49998ae132ca4b3d1d9eec57', 墨幽乾: '6397c53c5afdd127f99f1956c0d5e177', 墨余晖: 'ab0c92b5cadb724f966b23074e100b87',
  })) {
    const [first, other] = portraitOptions(name)
    assert.equal(first.split('/').at(-1), file + '.png')
    assert.equal(session.current(name), first)
    session.next(name)
    assert.ok(other && session.current(name) === other)
    session.next(name)
    assert.equal(session.current(name), first)
  }
})

test('巴尔到 80 自动显示指定红发立绘，可换回机甲，回档后重新判断', () => {
  const name = scenePortraitName('烬夜圣祖·巴尔')
  assert.equal(name, scenePortraitName('巴尔'))
  const session = createPortraitSelection(() => 0.99)
  const mech = session.current(name)
  assert.match(mech, /345115640b83ae4f313263ed245ab868\.png$/)
  for (const score of [undefined, NaN, 0, 79]) {
    assert.deepEqual(portraitOptions(name, score), [mech])
    session.next(name, score)
  }
  const red = session.current(name, 80)
  assert.match(red, /909ff4c3ffee9bc189c88784357e70ea\.png$/)
  assert.deepEqual(portraitOptions(name, 80), [red, mech])
  session.next(name, 80)
  assert.equal(session.current(name, 90), mech)
  assert.equal(createPortraitSelection().current(name, 90), red)
  session.clearLocked(new Map([[name, 79]]))
  assert.equal(session.current(name, 79), mech)
  assert.equal(session.current(name, 80), red)
})

test('梦涵按当前好感度自动换装，预加载仅取当前颜色', () => {
  const name = scenePortraitName('新梦涵')
  const session = createPortraitSelection()
  for (const score of [0, 79, 80, 100, 50]) {
    const src = session.current(name, score)
    assert.match(src, score >= 80 ? /43476e86ce9501ac37953e2ee966373c\.png$/ : /Q%40SOZX\]SK5\(M_RR~VH8%609GY\.png$/)
    session.next(name, score)
    assert.deepEqual(portraitOptions(name, score), [src])
  }
})

test('好感度按当前档的面板与在场别名读取，离场取最近面板，不取历史峰值', () => {
  const variables = {state: {在场人物: [], 角色面板: []}}
  const chat = {variables, codex: [{name:'烬夜圣祖', floor:0, peak:100}, {name:'梦涵', peak:100}],
    messages: [{variablesAfter: {state: {角色面板: [{姓名:'巴尔', 好感度:79}]}}}]}
  assert.deepEqual([...portraitAffinities(chat)], [['烬夜圣祖',79]])
  variables.cardData = {在场人物: {'新梦涵':{好感度:'80'}, 巴尔:{好感度:90}}, 角色面板: {'烬夜圣祖·巴尔':{好感度:0}}}
  assert.deepEqual([...portraitAffinities(chat)], [['梦涵',80],['烬夜圣祖',0]])
  assert.equal(portraitAffinities({variables:{state:{角色面板:[{姓名:'巴尔',好感度:80}]}}}).get('烬夜圣祖'), 80)
})

test('降尘 rolls once per page, shares the selected art across aliases, and cycles by hand', () => {
  const name = canonical('仙僵降尘')
  const [first, second] = portraitOptions(name)
  assert.match(first, /27279ed5cda804518c67e0d1e662e348\.png$/)
  assert.match(second, /7394ee9dd12775032588c8e7fde61760\.png$/)
  assert.equal(createPortraitSelection(() => 0.99).current(name), second)
  const session = createPortraitSelection(() => 0)
  const changes = []
  const stop = session.subscribe(() => changes.push(session.current('降尘')))
  assert.equal(session.current(name), first)
  session.next('天蝶')
  session.next(name)
  assert.equal(session.current('降尘'), second)
  assert.equal(session.current(name), second)
  session.next(name)
  stop()
  session.next(name)
  assert.deepEqual(changes, [second, first])
})

test('old save aliases reuse the same codex entries without adding 勿忘 to the mortal roster', () => {
  const scene = names => ({ state: {
    世界定位: { 当前界域: '凡界', 当前场景: '山村' }, 角色面板: [], 灵兽面板: [],
    在场人物: names.map(姓名 => ({ 姓名 })),
  } })
  const old = scene(['浅间晓', '阿芸', '新涂山鸾', '殷凫', '新柳飞絮', '新勿忘', '小白龙', 'ChatGPT'])
  const now = scene([])
  const chat = ensureCodex({ codexRevision: 7, codex: [], discoveries: [], variables: now,
    messages: [old, now].map(variablesAfter => ({ variablesAfter })) })
  assert.deepEqual(chat.codex.map(e => e.name), ['浅间咲', '阿芸·艾尼瓦尔', '涂山鸾', '柳飞絮', 'ChatGPT'])
  assert.ok(!chat.discoveries.some(e => e.name.includes('勿忘')))
  assert.ok(chat.discoveries.some(e => e.kind === '灵兽' && e.name === '殷凫'))
})

function mockBrowser(t) {
  const stored = new Map()
  const calls = []
  const store = {
    match: async key => stored.get(key)?.clone(),
    put: async (key, value) => { stored.set(key, value) },
  }
  const browser = {
    caches: { open: async () => store },
    Image: class { async decode() {} },
    fetch: async (url, init) => { calls.push({ url, init }); return image() },
  }
  for (const [key, value] of Object.entries(browser)) {
    const before = Object.getOwnPropertyDescriptor(globalThis, key)
    Object.defineProperty(globalThis, key, { configurable: true, writable: true, value })
    t.after(() => before ? Object.defineProperty(globalThis, key, before) : Reflect.deleteProperty(globalThis, key))
  }
  return { stored, calls }
}

test('灵药鉴赏的药材和丹药使用同名图床原图，年份别名共用缓存', async t => {
  const meds = collectionList([], '灵界', '灵药鉴赏')
  assert.equal(meds.filter(m => medicineType(m) === '丹药').length, 37)
  assert.equal(meds.filter(m => medicineType(m) === '药草').length, 51)
  const urlFor = name => itemArt[itemKey({kind:'灵药鉴赏', name})]
  for (const {name} of meds) {
    const url = urlFor(name)
    assert.equal(new URL(url).origin, 'https://fastly.jsdelivr.net')
    assert.ok(portraitOrigin(url).endsWith('/lingjiedanyao/' + name + '.png'))
    if (name === '天躯果' || name === '化灵露') assert.doesNotMatch(url, /@main/)
  }
  const { calls } = mockBrowser(t)
  await loadPortrait(urlFor('养魂木（千年）'))
  await loadPortrait(urlFor('养魂木'))
  assert.deepEqual(calls.map(c => c.url), [urlFor('养魂木')])
})

test('shared requests use the hosted URL as the key and refresh after 90 days', async t => {
  const { stored, calls } = mockBrowser(t)
  const url = urls[0]
  const [full, thumb] = await Promise.all([loadPortrait(url), loadPortrait(url)])
  assert.equal(full.size, 128)
  assert.equal(full, thumb)
  assert.equal(calls.length, 1)
  assert.equal(calls[0].init.credentials, 'omit')
  const date = Number(stored.get(url).headers.get('x-saved-at'))
  const day = 86400000
  const clock = t.mock.method(Date, 'now', () => date + 89 * day)
  assert.equal((await loadPortrait(url)).size, 128)
  assert.equal(calls.length, 1)
  clock.mock.mockImplementation(() => date + 91 * day)
  await loadPortrait(url)
  assert.equal(calls.length, 2)
  assert.equal(Number(stored.get(url).headers.get('x-saved-at')), Date.now())
  for (const other of ['/api/world/portrait/user', 'data:image/jpeg;base64,123', url + '?other']) {
    assert.equal(await loadPortrait(other), undefined)
  }
  assert.equal(calls.length, 2)
  assert.equal(stored.size, 1)
})

test('bad CDN files use the original, and a failed refresh preserves the last valid image', async t => {
  const { stored } = mockBrowser(t)
  const url = urls[1]
  const requests = []
  globalThis.fetch = async source => {
    requests.push(source)
    return source === url ? new Response('\r\n', { headers: { 'Content-Type': 'image/png' } }) : image()
  }
  assert.equal((await loadPortrait(url)).size, 128)
  assert.deepEqual(requests, [url, portraitOrigin(url)])
  const valid = stored.get(url)
  valid.headers.set('x-saved-at', '0')
  globalThis.Image = class { async decode() { throw Error('corrupt') } }
  assert.equal((await loadPortrait(url)).size, 128)
  assert.equal(stored.get(url), valid)
  assert.equal(await loadPortrait(urls[2]), undefined)
  assert.equal(stored.size, 1)
  globalThis.Image = class { async decode() {} }
  globalThis.caches.open = async () => { throw Error('disabled') }
  assert.equal((await loadPortrait(urls[2])).size, 128)
})

test('赵灵泽通过原生图片预载，保留站内登录状态且不写公共缓存', async t => {
  const { stored } = mockBrowser(t)
  const loaded = []
  globalThis.Image = class { async decode() { loaded.push(this.src) } }
  const url = linkedPortraits.get('赵灵泽')
  const stop = preloadPortraits([url])
  await setImmediate()
  stop()
  assert.deepEqual(loaded, [url])
  assert.equal(stored.size, 0)
})

test('preload deduplicates, runs two low priority requests and drops queued work on close', async t => {
  mockBrowser(t)
  const started = []
  const gate = Promise.withResolvers()
  globalThis.fetch = async (url, options) => {
    started.push([url, options.priority])
    await gate.promise
    return image()
  }
  const stop = preloadPortraits([undefined, urls[0], ...urls])
  await setImmediate()
  assert.deepEqual(started, [[urls[0], 'low'], [urls[1], 'low']])
  stop()
  gate.resolve()
  await Promise.all([loadPortrait(urls[0]), loadPortrait(urls[1])])
  assert.equal(started.length, 2)
})
