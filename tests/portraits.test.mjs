import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { canonical, ensureCodex, mortalRoster } from '../src/codex.ts'
import { linkedPortraits, portraitOrigin } from '../src/linkedPortraits.ts'
import { loadPortrait, preloadPortraits } from '../src/portraitCache.ts'

const art = [...linkedPortraits].filter(([name]) => name !== '月姬')
const urls = art.map(([, url]) => url)
const image = () => new Response(new Uint8Array(128), { headers: { 'Content-Type': 'image/png' } })

test('the 52 hosted originals match 51 people and one beast, including old save aliases', () => {
  assert.equal(art.length, 52)
  assert.equal(new Set(urls).size, 52)
  for (const url of urls) {
    assert.equal(new URL(url).origin, 'https://fastly.jsdelivr.net')
    assert.equal(new URL(portraitOrigin(url)).origin, 'https://raw.githubusercontent.com')
  }
  assert.deepEqual(art.filter(([name]) => !mortalRoster.some(p => p.name === name)).map(([n]) => n), ['殷凫'])
  assert.equal(canonical('新月姬'), '月姬')
  assert.equal(canonical('阿芸-艾尼瓦尔'), '阿芸·艾尼瓦尔')
  assert.doesNotMatch(linkedPortraits.get(canonical('托娅')), /@main/)
  const scene = names => ({ state: {
    世界定位: { 当前界域: '凡界', 当前场景: '山村' }, 角色面板: [], 灵兽面板: [],
    在场人物: names.map(姓名 => ({ 姓名 })),
  } })
  const old = scene(['浅间晓', '阿芸', '新涂山鸾', '殷凫'])
  const now = scene([])
  const chat = ensureCodex({ codexRevision: 6, codex: [], discoveries: [], variables: now,
    messages: [old, now].map(variablesAfter => ({ variablesAfter })) })
  assert.deepEqual(chat.codex.map(e => e.name), ['浅间咲', '阿芸·艾尼瓦尔', '涂山鸾'])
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
