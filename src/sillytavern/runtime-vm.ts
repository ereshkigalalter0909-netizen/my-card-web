import release from '@jitl/quickjs-singlefile-cjs-release-sync'
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core'
import runtime from './tavern-runtime.txt?raw'
import type { ScriptJob, ScriptResult } from './tavern'
import { isRecord } from '../session'

const variant = 'default' in release ? release.default as typeof release : release
const moduleReady = newQuickJSWASMModuleFromVariant(variant)

export async function evaluate(job: ScriptJob): Promise<ScriptResult> {
  const module = await moduleReady
  const vm = module.newContext()
  try {
    vm.runtime.setMemoryLimit(48 * 1024 * 1024)
    vm.runtime.setMaxStackSize(512 * 1024)
    const until = Date.now() + 2000
    vm.runtime.setInterruptHandler(() => Date.now() > until)
    const input = JSON.stringify(JSON.stringify(job))
    const start = vm.evalCode(runtime + '\nvar __result; run(JSON.parse(' + input + ')).then(v=>{__result=JSON.stringify(v)})')
    if (start.error) {
      start.error.dispose()
      throw Error('脚本初始化失败')
    }
    start.value.dispose()
    const jobs = vm.runtime.executePendingJobs(10000)
    if (jobs.error) {
      jobs.error.dispose()
      throw Error('脚本任务失败')
    }
    const result = vm.unwrapResult(vm.evalCode('typeof __result==="string" && __result.length<=4000000 ? __result : ""'))
    const raw = vm.getString(result)
    result.dispose()
    if (!raw) throw Error('脚本未完成或结果过大')
    const data = JSON.parse(raw)
    if (!isRecord(data.patch) || !Array.isArray(data.outputs) || data.outputs.length !== job.items.length ||
        !Array.isArray(data.errors) || ![...data.outputs,...data.errors].every(v => typeof v === 'string')) throw Error('无效脚本结果')
    return data
  } finally {
    vm.dispose()
  }
}
