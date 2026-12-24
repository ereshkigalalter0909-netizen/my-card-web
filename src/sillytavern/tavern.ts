import type { PromptMessage } from './prompt-assembler'
import type { Schedule, Selection } from './scheduler'

export type ScriptJob = {
  opening?: boolean
  schedule?: Schedule
  items: {stage?: 'characters' | 'locations'; pinnedName?: string; environment?: boolean; name: string; source: string}[]
  book: [string,string][]
  state: Record<string, unknown>
  dice: object
  history: PromptMessage[]
  after: boolean
}
export type ScriptResult = {outputs: string[]; errors: string[]; patch: Record<string, unknown>; breakdown?: Selection[]}
export class ScriptError extends Error {
  constructor() { super('世界书脚本运行失败或超时，请检查测试预览。') }
}

export async function runScripts(job: ScriptJob, signal?: AbortSignal): Promise<ScriptResult> {
  signal?.throwIfAborted()
  if (!job.items.length) return {outputs: [], errors: [], patch: {}}
  if (import.meta.env.SSR) return (await import('./runtime-vm')).evaluate(job)
  const worker = new Worker(new URL('./tavern.worker.ts', import.meta.url), { type:'module' })
  let stop: () => void = () => {}
  const timeout = setTimeout(() => stop(), 8000)
  try {
    return await new Promise<ScriptResult>((resolve,reject) => {
      stop = () => reject(new ScriptError())
      signal?.addEventListener('abort',stop,{once:true})
      worker.onerror = stop
      worker.onmessage = ({data}) => data ? resolve(data) : stop()
      worker.postMessage(job)
    })
  } finally {
    clearTimeout(timeout)
    signal?.removeEventListener('abort',stop)
    worker.terminate()
  }
}
