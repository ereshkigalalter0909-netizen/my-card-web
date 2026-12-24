import { isRecord } from '../session'
import type { PromptMessage } from './prompt-assembler'
import { WaveReply, waveRequest, type WaveOptions } from './wave-tools'
import { StreamTagParser, type StreamPreview } from './stream-parser'

export type Endpoint = { baseUrl: string; apiKey: string; model: string }
export type ApiSettings = Endpoint & { secondary?: Endpoint & { enabled: boolean } }
type Target = 'primary' | 'secondary'
type Task = 'story' | 'summary' | 'vars' | 'metadata'
type Progress = (preview: StreamPreview) => void

function endpointUrl(baseUrl: string, route: 'chat/completions' | 'models') {
  const url = new URL(baseUrl.trim())
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash)
    throw new Error('请填写不含密钥和查询参数的 API 基础地址。')
  url.pathname = url.pathname.replace(/\/+$/, '').replace(/\/chat\/completions$/, '') + '/' + route
  return url.href
}

export function completionUrl(baseUrl: string) {
  return endpointUrl(baseUrl, 'chat/completions')
}

export async function listModels(baseUrl: string, key: string, signal: AbortSignal) {
  let url: string
  try { url = endpointUrl(baseUrl, 'models') }
  catch { throw new Error('请填写完整的 HTTP 或 HTTPS 基础地址，不含密钥和查询参数。') }
  const timeout = AbortSignal.timeout(20000)
  let response: Response
  let payload: unknown
  try {
    response = await fetch(url, {
      headers: key.trim() ? { Authorization: 'Bearer ' + key.trim() } : {},
      credentials: 'omit', cache: 'no-store', redirect: 'error',
      signal: AbortSignal.any([signal, timeout]),
    })
    if (response.ok) payload = await response.json()
  } catch (error) {
    if (timeout.aborted) throw new Error('连接超时，请稍后重试。')
    if (error instanceof SyntaxError) throw new Error('返回内容不是 JSON，请检查接口路径。')
    throw new Error('连接失败，请检查地址、网络或服务商的跨域设置。')
  }
  if (!response.ok) {
    const reasons: Record<number, string> = {
      401: '密钥无效或缺失', 403: '没有读取模型的权限',
      404: '请检查基础地址或手动填写模型', 405: '服务不支持拉取列表，请手动填写模型',
      429: '请求过于频繁，请稍后重试',
    }
    throw new Error('HTTP ' + response.status + ' · ' + (reasons[response.status] ?? '获取模型失败'))
  }
  const rows = isRecord(payload) ? payload.data ?? payload.models : payload
  if (!Array.isArray(rows)) throw new Error('无法识别模型列表，请手动填写模型。')
  const ids = new Set<string>()
  for (const row of rows) {
    const id = isRecord(row) ? row.id ?? row.name : row
    if (typeof id === 'string' && id.trim()) ids.add(id.trim())
  }
  if (!ids.size) throw new Error('未找到可用模型，请检查权限或手动填写。')
  return [...ids].sort()
}

function choiceOf(data: unknown, tools: boolean) {
  if (!isRecord(data) || data.error || !Array.isArray(data.choices)) throw new Error('接口返回异常。')
  const choice: unknown = data.choices[0]
  if (choice === undefined && data.usage) return null
  if (!isRecord(choice)) throw new Error('接口未返回有效回复。')
  if (choice.finish_reason != null && choice.finish_reason !== 'stop' &&
    !(tools && choice.finish_reason === 'tool_calls')) throw new Error('模型未正常完成输出。')
  return choice
}

async function readReply(response: Response, signal: AbortSignal, streaming: boolean, activity: () => void, onProgress?: Progress, parser = new StreamTagParser(), wave?: WaveOptions) {
  if (!response.ok) throw new Error('HTTP ' + response.status)
  const tool = new WaveReply()
  let toolStop = false
  let reasoning = ''
  function accept(message: Record<string, unknown>) {
    if (wave) tool.receive(message.tool_calls)
    if (typeof message.reasoning_content === 'string') reasoning += message.reasoning_content
    if (message.content || message.reasoning_content) feed(message.content ?? '')
  }
  function feed(content: unknown) {
    if (typeof content !== 'string') return
    const preview = parser.feed(content)
    preview.thinking = reasoning + preview.thinking
    onProgress?.(preview)
  }
  const type = response.headers.get('content-type') ?? ''
  if (type.includes('application/json') || (!streaming && !type.includes('text/event-stream'))) {
    const choice = choiceOf(await response.json(), !!wave)
    toolStop = choice?.finish_reason === 'tool_calls'
    if (isRecord(choice?.message)) accept(choice.message)
  } else {
    if (!response.body) throw new Error('缺少响应流。')
    const reader = response.body.pipeThrough(new TextDecoderStream('utf-8', { fatal: true })).getReader()
    let buffer = ''
    let done = false
    let stopped = false
    function line(text: string) {
      const row = text.trim()
      if (!row || row.startsWith(':')) return
      if (row.startsWith('event: error')) throw new Error('服务端中断了输出。')
      if (!row.startsWith('data:')) return
      const payload = row.slice(5).trim()
      if (payload === '[DONE]') { done = true; return }
      const choice = choiceOf(JSON.parse(payload), !!wave)
      if (isRecord(choice?.delta)) accept(choice.delta)
      if (choice?.finish_reason === 'stop') stopped = true
      if (choice?.finish_reason === 'tool_calls') toolStop = true
    }
    const cancel = () => { void reader.cancel().catch(() => {}) }
    signal.addEventListener('abort', cancel, { once: true })
    try {
      while (!done) {
        signal.throwIfAborted()
        const part = await reader.read()
        if (part.done) {
          if (buffer) line(buffer)
          break
        }
        activity()
        buffer += part.value
        const lines = buffer.split(/[\r\n]/)
        buffer = lines.pop()!
        for (const text of lines) {
          line(text)
          if (done) break
        }
      }
    } finally {
      signal.removeEventListener('abort', cancel)
      cancel()
    }
    signal.throwIfAborted()
    if (!done && !stopped && !toolStop) throw new Error('响应流提前断开。')
  }
  signal.throwIfAborted()
  if (wave && (tool.name || toolStop)) {
    const payload = tool.finish(wave)
    if (typeof payload !== 'string') return { call: payload }
    parser = new StreamTagParser()
    feed(payload)
  }
  const result = parser.finish()
  result.thinking = reasoning + result.thinking
  if (!result.maintext.trim()) throw new Error('接口没有返回可用内容。')
  return { ...result, viaOutput: tool.name === 'actual_content' }
}

export function createApiRouter(settings: ApiSettings, deps: {
  wave?: WaveOptions
  auxiliary?: PromptMessage[]
  fetch?: typeof fetch; timeoutMs?: number; parser?: StreamTagParser
  sampling?: { temperature?: number; top_p?: number; max_tokens?: number; frequency_penalty?: number; presence_penalty?: number }
} = {}) {
  const request = deps.fetch ?? globalThis.fetch
  function targetFor(task: Task): Target {
    return task !== 'story' && settings.secondary?.enabled ? 'secondary' : 'primary'
  }

  async function callOnce(target: Target, task: Task, messages: PromptMessage[], signal: AbortSignal, onProgress?: Progress) {
    const endpoint = target === 'primary' ? settings : settings.secondary!
    const headers = new Headers({ 'Content-Type': 'application/json' })
    if (endpoint.apiKey.trim()) headers.set('Authorization', 'Bearer ' + endpoint.apiKey.trim())
    const idle = new AbortController()
    const attempt = AbortSignal.any([signal, idle.signal])
    let timer: ReturnType<typeof setTimeout> | undefined
    function activity() {
      clearTimeout(timer)
      timer = setTimeout(() => idle.abort(new DOMException('接口长时间未响应', 'TimeoutError')), deps.timeoutMs ?? 600_000)
    }
    try {
      const wave = task === 'story' ? deps.wave : undefined
      const plan = waveRequest(messages, wave)
      const send = async (payload: object) => {
        attempt.throwIfAborted()
        activity()
        const response = await request(completionUrl(endpoint.baseUrl), {
          method: 'POST', headers, signal: attempt, credentials: 'omit', redirect: 'error',
          body: JSON.stringify({ ...deps.sampling, model: endpoint.model.trim(), stream: task === 'story', ...payload }),
        })
        attempt.throwIfAborted()
        activity()
        return response
      }
      let enabled = plan.fields.tools ? { reference: !!plan.count, output: !!wave?.output } : undefined
      let warning = plan.warning
      let response = await send({messages:plan.messages, ...plan.fields})
      if (enabled && [400, 422].includes(response.status)) {
        const error = await response.text()
        if (!/\btools?\b|tool_choice|function[_ ]calling|工具调用/i.test(error)) throw new Error('HTTP ' + response.status)
        enabled = undefined
        warning = '接口拒绝了浪潮工具，本轮已用完整原消息重试。'
        response = await send({messages})
      }
      let reply = await readReply(response, attempt, task === 'story', activity, onProgress,
        task === 'story' ? deps.parser : undefined, enabled)
      const requestedReference = reply.call
      if (reply.call) {
        // The reference is read-only. Answer once and remove it from the available tools.
        if (!plan.material) throw new Error('本轮没有可用的浪潮资料。')
        const next = await send({ messages:[...plan.messages,
          {role:'assistant',content:null,tool_calls:[reply.call]},
          {role:'tool',tool_call_id:reply.call.id,content:plan.material}] })
        reply = await readReply(next, attempt, true, activity, onProgress)
        if (reply.call) throw new Error('重复的资料调用。')
      }
      if (warning) reply.warnings.push(warning)
      const waveInfo = []
      if (wave?.reference || wave?.output) {
        if (enabled?.reference) waveInfo.push('资料工具已发送 ' + plan.count + ' 条' + (requestedReference ? '（已回传）' : ''))
        if (enabled?.output) waveInfo.push(reply.viaOutput ? '正文工具已返回' : '接口直接返回正文')
        if (!enabled || plan.warning) waveInfo.push('资料保留在消息中')
      }
      return { ...reply, waveInfo: waveInfo.join(' · ') }
    } catch (error) {
      attempt.throwIfAborted()
      throw error
    } finally {
      clearTimeout(timer)
    }
  }

  async function call(task: Task, messages: PromptMessage[], signal: AbortSignal, onProgress?: Progress) {
    const target = targetFor(task)
    let fallbackWarning = '次接口失败，已回退到主接口。'
    try {
      const result = await callOnce(target, task, messages, signal, onProgress)
      if (target === 'secondary') {
        if (result.warnings.length) fallbackWarning = '次接口变量 JSON 无效，已回退到主接口。'
        if ((task !== 'vars' && !result.sum) || (task !== 'summary' && (!result.varsRaw.trim() || result.warnings.length)))
          throw new Error(fallbackWarning)
      }
      return { result, targetUsed: target, fallbackWarning: '' }
    } catch (error) {
      signal.throwIfAborted()
      if (target === 'primary') throw error
      const result = await callOnce('primary', task, messages, signal)
      return { result, targetUsed: 'primary' as const, fallbackWarning }
    }
  }

  async function generate(messages: PromptMessage[], signal: AbortSignal, onProgress?: Progress, summary = '<sum>本层摘要</sum>') {
    const { result } = await call('story', messages, signal, onProgress)
    if (!settings.secondary?.enabled) return result
    // One auxiliary request keeps the summary and variable patch on the same turn.
    const context = [...(deps.auxiliary ?? messages)]
    const last = context.at(-1)
    if (last?.role === 'system' && last.content.startsWith('[当前变量状态]')) {
      context[context.length - 1] = { ...last, content: last.content.split('\n\n[输出格式]\n')[0] }
    }
    const metadata: PromptMessage[] = [
      ...context, { role: 'assistant', content: result.maintext },
      { role: 'user', content: '仅输出 ' + summary + ' <vars>本轮变化的 JSON 对象</vars>，无变化时填 {}。不要续写正文。' },
    ]
    const { result: extra, fallbackWarning } = await call(summary ? 'metadata' : 'vars', metadata, signal)
    signal.throwIfAborted()
    if (fallbackWarning) result.warnings.push(fallbackWarning)
    result.warnings.push(...extra.warnings)
    if (extra.sum) result.sum = extra.sum
    if (extra.varsRaw) {
      result.patch = extra.patch
      result.varsRaw = extra.varsRaw
    }
    return result
  }

  return { call, generate, targetFor }
}

export function readApiSettings(form: FormData): ApiSettings | null {
  if (!form.has('online')) return null
  function endpoint(prefix: string): Endpoint {
    const value = (field: string) => String(form.get(prefix + field) ?? '').trim()
    const model = value('Model')
    if (!model) throw new Error('请填写模型名。')
    const baseUrl = value('Url')
    completionUrl(baseUrl)
    return { model, baseUrl, apiKey: value('Key') }
  }
  return {
    ...endpoint('primary'),
    secondary: form.has('split') ? { ...endpoint('secondary'), enabled: true } : undefined,
  }
}

// Kept outside the four-table archive. Never include credentials in exported presets.
const key = 'zhutian.connection.v1'
export function localApiSettings(): ApiSettings | null {
  try {
    const saved = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!saved) return null
    for (const endpoint of [saved, ...(saved.secondary ? [saved.secondary] : [])]) {
      completionUrl(endpoint.baseUrl)
      if (typeof endpoint.model !== 'string' || !endpoint.model.trim() || typeof endpoint.apiKey !== 'string') return null
    }
    return saved
  } catch { return null }
}

export function saveLocalApi(settings: ApiSettings | null) {
  if (settings) localStorage.setItem(key, JSON.stringify(settings))
  else localStorage.removeItem(key)
}

