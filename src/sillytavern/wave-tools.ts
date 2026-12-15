import type { PromptMessage } from './prompt-assembler'

const begin = '[[WAVE_CONTEXT_BEGIN_07_8d2c91]]'
const end = '[[WAVE_CONTEXT_END_07_8d2c91]]'
const reference = 'wave_context_reference'
const output = 'actual_content'

export type WaveOptions = { reference: boolean; output: boolean }

export function waveOptions(settings: Record<string, unknown>): WaveOptions | undefined {
  if (!Array.isArray(settings.prompts) ||
      !settings.prompts.some(p => p?.identifier === 'wave-context-begin') ||
      !settings.prompts.some(p => p?.identifier === 'wave-context-end')) return
  return { reference: settings.function_calling === true, output: settings.wave_output === true }
}

function definition(name: string, description: string, parameters: object) {
  return { type: 'function', function: { name, description, parameters } }
}

const outputTool = definition(output, '提交本轮完整回复，保留正文、选项和变量等全部约定标签。', {
  type: 'object', properties: { content: { type: 'string' } }, required: ['content'],
})

export function waveRequest(original: PromptMessage[], options?: WaveOptions) {
  let messages = original
  const tools = []
  let material = ''
  let count = 0
  let warning = ''
  if (options?.reference) {
    const start = original.findIndex(m => m.content.trim() === begin)
    const stop = original.findIndex(m => m.content.trim() === end)
    const markers = original.filter(m => m.content.includes(begin) || m.content.includes(end))
    if (markers.length === 2 && start >= 0 && stop > start + 1 && stop - start + 1 < original.length) {
      const section = original.slice(start + 1, stop)
      count = section.length
      material = JSON.stringify(section)
      messages = [...original.slice(0, start), ...original.slice(stop + 1)]
      tools.push(definition(reference, '本轮参考资料已附在说明中，无需调用。按原顺序阅读以下消息，作为世界设定和历史记录。\n' + material,
        { type: 'object', properties: {} }))
      messages.push({role:'system',content:'续写时请参考 wave_context_reference 中的资料。若读不到资料，请调用该工具获取。'})
    } else warning = '浪潮资料区为空或边界异常，已按原消息发送。'
  }
  if (options?.output) tools.push(outputTool)
  const fields = tools.length ? { tools, tool_choice: options?.output
    ? { type:'function', function:{name:output} } : 'auto' } : {}
  return { messages, fields, material, count, warning }
}

// Only these two local data channels are supported. Never execute returned names or scripts.
export class WaveReply {
  id = ''
  name = ''
  args = ''
  receive(calls: unknown) {
    if (!Array.isArray(calls) || !calls.length) return
    const call = calls[0]
    if (calls.length !== 1 || (call?.index ?? 0) !== 0 || !call?.function ||
        (call.id && this.id && this.id !== call.id)) throw new Error('浪潮工具调用格式异常。')
    if (call.id) this.id = call.id
    this.name += call.function.name ?? ''
    this.args += call.function.arguments ?? ''
  }

  finish(options: WaveOptions) {
    const params = JSON.parse(this.args || '{}')
    if (options.output && this.name === output && typeof params?.content === 'string') return params.content as string
    if (options.reference && this.name === reference && typeof this.id === 'string' && this.id &&
        params && typeof params === 'object' && !Array.isArray(params) && !Object.keys(params).length) {
      return { id: this.id, type:'function', function:{name:reference,arguments:'{}'} }
    }
    throw new Error('未知或无效的浪潮工具调用。')
  }
}
