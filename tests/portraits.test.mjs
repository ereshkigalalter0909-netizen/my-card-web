import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { canonical, ensureCodex, mortalRoster, spiritRoster } from '../src/codex.ts'
import { createPortraitSelection, linkedPortraits, portraitOptions, portraitOrigin, scenePortraitName } from '../src/linkedPortraits.ts'
import { loadPortrait, preloadPortraits } from '../src/portraitCache.ts'

const art = [...linkedPortraits].filter(([name]) => name !== '月姬')
const urls = art.map(([, url]) => url)
const image = () => new Response(new Uint8Array(128), { headers: { 'Content-Type': 'image/png' } })

test('hosted originals cover 85 mortal profiles, 47 spirit profiles and one beast', () => {
  assert.equal(art.length, 133)
  const all = art.flatMap(([name]) => portraitOptions(name))
  assert.equal(all.length, 136)
  assert.equal(new Set(all).size, all.length)
  for (const url of all) {
    assert.equal(new URL(url).origin, 'https://fastly.jsdelivr.net')
    assert.equal(new URL(portraitOrigin(url)).origin, 'https://raw.githubusercontent.com')
  }
  const coverage = roster => roster.filter(p => art.some(([name]) => name === p.name))
  assert.equal(coverage(mortalRoster).length, 85)
  assert.equal(coverage(spiritRoster).length, 47)
  assert.deepEqual(art.filter(([name]) => ![...mortalRoster, ...spiritRoster].some(p => p.name === name)).map(([n]) => n), ['殷凫'])
  assert.equal(canonical('新月姬'), '月姬')
  assert.equal(canonical('阿芸-艾尼瓦尔'), '阿芸·艾尼瓦尔')
  assert.doesNotMatch(linkedPortraits.get(canonical('托娅')), /@main/)
})

test('馋影、姜雪柔和饕雪在图鉴与在场面板共用一张图床立绘', () => {
  for (const name of ['馋影','姜雪柔','饕雪']) {
    assert.equal(scenePortraitName(name),'饕雪')
    assert.deepEqual(portraitOptions(canonical(name)),[linkedPortraits.get('饕雪')])
  }
  assert.match(linkedPortraits.get('饕雪'),/6bd2bc3914887c42cfba775e72e1ce20\.png$/)
})

test('the two new folders resolve to 51 images for 49 existing characters', () => {
  const batch = art.flatMap(([name]) => portraitOptions(name)
    .filter(url => url.includes('/lingjie')).map(url => ({ name, url })))
  assert.equal(batch.length, 51)
  assert.equal(new Set(batch.map(row => row.name)).size, 49)
  for (const {name, url} of batch) {
    assert.equal(canonical(name), name)
    assert.match(url, /@main\/lingjie2?\/(?:[a-f0-9]{32}|赵曦月)\.png$/)
  }
  for (const [alias, file] of Object.entries({
    红绡夫人: '206a258ca74edadd06d600a5ccbf9cf7',
    洛璃: 'e8def4cdbf8f2200a44f82d3b957e8ba',
    寒魄女妖: '5e1dd9bb96995c81210eec3329345e85',
    白挽: '5e1dd9bb96995c81210eec3329345e85',
    天蝉变: 'deebd81d1d23148afba091d775723549',
    新苏青檀: '48cbca7675bca8ef45ac1adccbf8bb6c',
    赵曦月: '赵曦月',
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
  assert.equal(file('张百辟'), '970674580838bdac925e26978c040f8b.png')
  assert.equal(file('梵天'), '82b8683f8e16f743434a774b3aaa5149.png')
  assert.equal(canonical('婵儿'), '杨婵')
  assert.equal(file('新司命玄'), '司命玄.png')
  assert.equal(file('姬灵均'), '33d010f0ee92c50708d61f35b0a19fce.png')
  assert.equal(file('阿芸-艾尼瓦尔'), '5b7d083ceefae16bdecec4b2fea4a582.png')
  for (const name of ['ChatGPT', '凰', '勿忘', '千问', '夜幽', '姬清舞', '姬皓月', '昙鸾菩萨',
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
    assert.deepEqual(portraitOptions(name), [])
    session.next(name)
    assert.equal(session.current(name), undefined)
    assert.equal(await loadPortrait(old), undefined)
  }
  assert.equal(calls.length, 0)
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
