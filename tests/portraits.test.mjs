import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { canonical, ensureCodex, mortalRoster } from '../src/codex.ts'
import { createPortraitSelection, linkedPortraits, portraitOptions, portraitOrigin } from '../src/linkedPortraits.ts'
import { loadPortrait, preloadPortraits } from '../src/portraitCache.ts'

const art = [...linkedPortraits].filter(([name]) => name !== '月姬')
const urls = art.map(([, url]) => url)
const image = () => new Response(new Uint8Array(128), { headers: { 'Content-Type': 'image/png' } })

test('hosted originals cover 86 mortal profiles, one beast and the non-catalogued 勿忘', () => {
  assert.equal(art.length, 88)
  const all = art.flatMap(([name]) => portraitOptions(name))
  assert.equal(all.length, 89)
  assert.equal(new Set(all).size, all.length)
  for (const url of all) {
    assert.equal(new URL(url).origin, 'https://fastly.jsdelivr.net')
    assert.equal(new URL(portraitOrigin(url)).origin, 'https://raw.githubusercontent.com')
  }
  assert.deepEqual(art.filter(([name]) => !mortalRoster.some(p => p.name === name)).map(([n]) => n).sort(), ['勿忘', '殷凫'])
  assert.equal(canonical('新月姬'), '月姬')
  assert.equal(canonical('阿芸-艾尼瓦尔'), '阿芸·艾尼瓦尔')
  assert.doesNotMatch(linkedPortraits.get(canonical('托娅')), /@main/)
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
  assert.equal(file('婵儿'), '杨婵.png')
  assert.equal(file('新司命玄'), '司命玄.png')
  assert.equal(file('姬灵均'), '33d010f0ee92c50708d61f35b0a19fce.png')
  assert.equal(file('阿芸-艾尼瓦尔'), '5b7d083ceefae16bdecec4b2fea4a582.png')
  for (const name of ['ChatGPT', '凰', '勿忘', '千问', '夜幽', '姬清舞', '姬皓月', '昙鸾菩萨',
    '曦瑶', '林清雪', '澹台烬瑶', '神斩', '素手医师', '莲隐师太', '烛云', '聆溪', '逅卿']) {
    assert.equal(file(name), name + '.png')
  }
  for (const [alias, name] of Object.entries({ 新柳飞絮: '柳飞絮', 新勿忘: '勿忘', 灵儿: '勿忘',
    小白龙: 'ChatGPT', 千问大小姐: '千问', 昙鸾: '昙鸾菩萨', 莲隐: '莲隐师太' })) {
    assert.equal(file(alias), file(name))
  }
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
