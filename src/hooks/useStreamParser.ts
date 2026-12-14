import { scenePatch } from '../environment'
import { useEffect, useRef, useState } from 'react'
import type { ItemLocks } from '../alchemy'
import { StreamTagParser, type StreamPreview } from '../sillytavern/stream-parser'
import { previewVariables, type ChatSession, type Variables } from '../sillytavern/chat'

type Draft = { input: string; replace: boolean; text: string; thinking: string; options: string[]; variables: Variables }

export function useStreamParser() {
  const [stream, setStream] = useState<Draft | null>(null)
  const timer = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearTimeout(timer.current), [])

  function begin(base: ChatSession, input: string, replace: boolean, signal: AbortSignal, locked?: ItemLocks) {
    const parser = new StreamTagParser()
    let target: StreamPreview = { maintext: '', options: [], thinking: '', patch: {} }
    let shown = 0, count = 0
    let patch = target.patch
    let variables = base.variables
    let drained: (() => void) | undefined
    const tick = () => {
      timer.current = undefined
      if (signal.aborted) return
      const remaining = target.maintext.length - shown
      shown += Math.min(remaining, Math.max(2, Math.ceil(remaining / 7)))
      if (/[\uD800-\uDBFF]/.test(target.maintext[shown - 1])) shown++
      if (count < target.options.length) count++
      if (target.patch !== patch) {
        variables = previewVariables(base, scenePatch(target.patch), locked)
        patch = target.patch
      }
      setStream({ input, replace, variables, thinking: target.thinking, text: target.maintext.slice(0, shown),
        options: target.options.slice(0, count) })
      if (shown < target.maintext.length || count < target.options.length) timer.current = window.setTimeout(tick, 24)
      else drained?.()
    }
    function progress(next: StreamPreview) {
      target = next
      if (!signal.aborted && timer.current === undefined) timer.current = window.setTimeout(tick, 20)
    }
    tick()
    return {
      parser, progress,
      finish: (final: StreamPreview) => new Promise<void>((resolve, reject) => {
        signal.throwIfAborted()
        const cancel = () => reject(signal.reason)
        signal.addEventListener('abort', cancel, { once: true })
        drained = () => { signal.removeEventListener('abort', cancel); resolve() }
        progress(final)
      }),
    }
  }

  function reset() {
    window.clearTimeout(timer.current)
    timer.current = undefined
    setStream(null)
  }
  return { stream, begin, reset }
}
