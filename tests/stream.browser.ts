import { waveBody } from '../src/sillytavern/wave-body'
import { completionUrl, createApiRouter } from '../src/sillytavern/api-router'
import { appendAssistantReply, createChat, truncateChatAt } from '../src/sillytavern/chat'
import { parseReply, StreamTagParser } from '../src/sillytavern/stream-parser'

const primary = { model: 'story', apiKey: 'test', baseUrl: 'https://main.invalid/v1/' }
const secondary = { model: 'extra', apiKey: '', baseUrl: 'https://extra.invalid', enabled: true }
const signal = new AbortController().signal
const event = (content: string) => 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] }) + '\r\n\r\n'
const complete = (content: string) => Response.json({ choices: [{ message: { content }, finish_reason: 'stop' }] })
const fail = () => new Response(null, { status: 503 })

export async function testStream() {
  let checks = 0
  function check(ok: boolean, message: string) {
    if (!ok) throw new Error(message)
    checks++
  }
  async function rejects(promise: Promise<unknown>, message: string) {
    const rejected = await promise.then(() => false, () => true)
    check(rejected, message)
  }

  const hidden = '<maintext>屏蔽</maintext><vars>{"spirit":0}</vars><option>忽略</option>'
  const text = '<thinking>' + hidden + '</thinking><maintext>风<think>隐</think>起</maintext>' +
    '<option> 登楼\r\n\n下山 </option><sum>转晴</sum><vars>{"npc":{"name":"甲"},"spirit":40}'
  const expected = parseReply(text)
  check(expected.maintext === '风起' && expected.thinking === hidden + '隐', '隔离思考区')
  check(expected.options.join() === '登楼,下山' && expected.sum === '转晴' && expected.patch.spirit === 40, '选项与未闭合补丁')
  for (let i = 0; i <= text.length; i++) {
    const parser = new StreamTagParser()
    const preview = parser.feed(text.slice(0, i))
    parser.feed(text.slice(i))
    check(!preview.maintext.includes('屏') && JSON.stringify(parser.finish()) === JSON.stringify(expected), '分片位置 ' + i)
  }
  check(parseReply('<think>隐</think>原文').maintext === '原文', '正文缺失')
  check(parseReply('原文<maintext> </maintext>').maintext === '原文<maintext> </maintext>', '空正文')
  check(parseReply('<maintext>夜雨').maintext === '夜雨' && parseReply('<option>停步').options[0] === '停步', '强制闭合')
  check(parseReply('<think><maintext>隐').maintext === '', '未闭合思考区')
  const wave = '<wave_plan>' + hidden + '</wave_plan><content>山中听雨。</content><option>甲\n乙</option><sum>雨</sum><vars>{"灵力":8}</vars>'
  const waveParser = new StreamTagParser()
  for (const part of wave) waveParser.feed(part)
  const parsedWave = waveParser.finish()
  check(parsedWave.maintext === '山中听雨。' && parsedWave.thinking === hidden && parsedWave.options.length === 2 &&
    parsedWave.patch.灵力 === 8 && !('spirit' in parsedWave.patch), '浪潮正文与不透明规划区')
  const view = waveBody('> **🕰 起：午时 → 止：未时** <!--wave-clock:1|2-->\n<wave_weather>阴天</wave_weather>\n山中听雨。')
  check(view.clock === '🕰 起：午时 → 止：未时' && view.weather === '阴天' && view.story === '山中听雨。', '天气与时间展示')
  const base = createChat(0, '困难')
  const decision = { title: '试探', action: 0, dice: 0, before: base.variables.stats }
  const first = appendAssistantReply(base, 1, text, decision, base.variables.stats)
  const second = appendAssistantReply(first, 2, '<maintext>雨</maintext><vars>{"npc":{"mood":1},"用户面板":{"灵力":32}}</vars>', decision, first.variables.stats)
  check(JSON.stringify(second.variables.overrides?.npc) === '{"name":"甲","mood":1}' && second.variables.stats.spirit === 32, '跨楼层深合并')
  check(truncateChatAt(second, 2).variables.stats.spirit === 40 && base.variables.stats.spirit !== 40, '快照隔离')
  const bad = appendAssistantReply(first, 2, '<maintext>照常</maintext><vars>{x}</vars>', decision, first.variables.stats)
  check(bad.messages.at(-1)?.parsed.warnings?.length === 1 && bad.variables.stats.spirit === 40, '损坏补丁')
  check(completionUrl(primary.baseUrl) === 'https://main.invalid/v1/chat/completions', '接口路径')

  const bytes = new TextEncoder().encode(event('<main') + event('text>山雨') + 'data: [DONE]\n\n')
  let offset = 0
  const stream = new ReadableStream({
    pull(controller) {
      if (offset < bytes.length) controller.enqueue(bytes.slice(offset, ++offset))
      else controller.close()
    },
  })
  const previews: string[] = []
  const router = createApiRouter(primary, { fetch: async () => new Response(stream) })
  const result = await router.generate([], signal, preview => previews.push(preview.maintext))
  check(result.maintext === '山雨' && previews.join() === ',山雨', '字节分片与实时预览')
  for (const response of [fail(), new Response(event('中断')), new Response(event('异常') + 'data: {"error":{}}\n'),
    Response.json({ choices: [{ message: { content: '截断' }, finish_reason: 'length' }] })]) {
    await rejects(createApiRouter(primary, { fetch: async () => response }).generate([], signal), '主接口异常')
  }

  const meta = '<sum>山雨将至</sum><vars>{"points":50}</vars>'
  for (const mode of ['normal', 'http', 'json', 'both']) {
    const trace: string[] = []
    const split = createApiRouter({ ...primary, secondary }, {
      fetch: async (_, init) => {
        const body = JSON.parse(String(init?.body))
        trace.push(body.model)
        if (body.stream) return complete('<maintext>山雨</maintext>')
        if (body.model === 'extra' && mode === 'json') return complete('<sum>雨</sum><vars>坏</vars>')
        return mode === 'both' || (body.model === 'extra' && mode === 'http') ? fail() : complete(meta)
      },
    })
    if (mode === 'both') await rejects(split.generate([], signal), '回退失败必须终止')
    else {
      const reply = await split.generate([], signal)
      check(reply.maintext === '山雨' && reply.sum === '山雨将至' && reply.patch.points === 50, '合并副任务')
      check(reply.warnings.length === (mode === 'normal' ? 0 : 1), '回退通知')
    }
    check(trace.join() === (mode === 'normal' ? 'story,extra' : 'story,extra,story'), '请求顺序')
  }
  const abort = new AbortController()
  let calls = 0
  const split = createApiRouter({ ...primary, secondary }, { fetch: async () => {
    if (++calls === 1) return complete('剧情')
    abort.abort()
    return fail()
  } })
  await rejects(split.generate([], abort.signal), '中止次接口')
  check(calls === 2, '主动取消不回退')
  return { checks }
}
