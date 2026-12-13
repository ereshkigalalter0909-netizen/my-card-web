import { isRecord } from '../session'

export const DEFAULT_TAGS = ['maintext', 'option', 'sum', 'vars', 'thinking', 'think'] as const
type Tag = typeof DEFAULT_TAGS[number] | 'content' | 'wave_plan'
type State = 'text' | 'tag' | 'body' | 'opaque'
type Patch = Record<string, unknown>
export type StreamPreview = { maintext: string; options: string[]; thinking: string; patch: Patch }
export type ParsedTags = StreamPreview & {
  raw: string
  sum: string
  thinking: string
  varsRaw: string
  patch: Patch
  warnings: string[]
}

// JSON objects merge recursively. Arrays and scalar values replace the old value.
export function deepMerge<T extends object>(base: T, patch: Patch): T & Patch {
  const result = structuredClone(base) as Patch
  for (const [key, value] of Object.entries(patch)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    const old = result[key]
    result[key] = isRecord(value) ? deepMerge(isRecord(old) ? old : {}, value) : structuredClone(value)
  }
  return result as T & Patch
}

const markers = [...DEFAULT_TAGS, 'wave_plan', 'content'].flatMap(tag => ['<' + tag + '>', '</' + tag + '>'])
const hidden = (tag: Tag | null) => tag === 'thinking' || tag === 'think' || tag === 'wave_plan'

export class StreamTagParser {
  private state: State = 'text'
  private active: Tag | null = null
  private suspended: Tag | null = null
  private pending = ''
  private raw = ''
  private fallback = ''
  private body = ''
  private maintext = ''
  private options: string[] = []
  private thinking = ''
  private sum = ''
  private vars: string[] = []
  private patch: Patch = {}
  private warnings: string[] = []
  private finished = false

  private contentState(): State {
    return !this.active ? 'text' : hidden(this.active) || this.active === 'vars' ? 'opaque' : 'body'
  }

  private line() {
    const value = this.body.trim()
    if (value) this.options.push(value)
    this.body = ''
  }

  private emit(text: string) {
    if (!hidden(this.active)) this.fallback += text
    switch (this.active) {
      case 'content':
      case 'maintext': this.maintext += text; break
      case 'wave_plan':
      case 'thinking':
      case 'think': this.thinking += text; break
      case 'sum': this.sum += text; break
      case 'option':
        if (text === '\n' || text === '\r') this.line()
        else this.body += text
        break
      case 'vars': this.body += text; break
    }
  }

  private close() {
    if (this.active === 'option') this.line()
    if (this.active === 'vars') {
      this.vars.push(this.body)
      try {
        const value: unknown = JSON.parse(this.body)
        if (!isRecord(value)) throw new TypeError()
        this.patch = deepMerge(this.patch, value)
      } catch {
        this.warnings.push('变量 JSON 无效，已跳过该补丁。')
      }
    }
    this.active = null
    this.body = ''
    this.state = 'text'
  }

  feed(chunk: string): StreamPreview {
    if (this.finished) throw new Error('解析已结束')
    this.raw += chunk
    for (const char of chunk) {
      if (char === '<') {
        if (this.pending) this.emit(this.pending)
        this.pending = '<'
        this.state = 'tag'
        continue
      }
      if (this.state !== 'tag') {
        this.emit(char)
        continue
      }
      this.pending += char
      const token = this.pending.toLowerCase()
      // Only the active tag's exact closing delimiter is meaningful in opaque mode.
      const candidates = this.contentState() === 'opaque' ? ['</' + this.active + '>'] : markers
      if (!candidates.some(marker => marker.startsWith(token))) {
        this.emit(this.pending)
        this.pending = ''
        this.state = this.contentState()
      } else if (char === '>') {
        const closing = token.startsWith('</')
        const tag = token.slice(closing ? 2 : 1, -1) as Tag
        if (closing && this.active !== tag) this.emit(this.pending)
        else if (hidden(tag)) {
          // An inline thought must not split an option or terminate the outer body.
          if (closing) {
            this.active = this.suspended
            this.suspended = null
          } else {
            this.suspended = this.active
            this.active = tag
          }
        }
        else {
          this.fallback += this.pending
          this.close()
          if (!closing) this.active = tag
        }
        this.pending = ''
        this.state = this.contentState()
      }
    }
    return { maintext: this.maintext, options: [...this.options], thinking: this.thinking, patch: this.patch }
  }

  finish(): ParsedTags {
    if (this.pending) this.emit(this.pending)
    this.pending = ''
    if (hidden(this.active)) this.active = this.suspended
    this.close()
    this.finished = true
    return {
      raw: this.raw, maintext: this.maintext.trim() || this.fallback,
      options: [...this.options], sum: this.sum.trim(), thinking: this.thinking,
      varsRaw: this.vars.join('\n'), patch: this.patch, warnings: [...this.warnings],
    }
  }
}

export function parseReply(content: string) {
  const parser = new StreamTagParser()
  parser.feed(content)
  return parser.finish()
}
