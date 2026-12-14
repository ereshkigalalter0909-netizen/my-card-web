import { useEffect, useRef, useState } from 'react'
import { planBatch } from '../alchemy'
import { createApiRouter, localApiSettings } from '../sillytavern/api-router'
import { appendAssistantReply, branchChat, type ChatSession } from '../sillytavern/chat'
import { assembleChatPrompt, loadPromptLibrary } from '../sillytavern/library'
import { useStreamParser } from './useStreamParser'

export function useSillytavern(chat: ChatSession, commit: (next: ChatSession, notice: string, branch: boolean) => Promise<void>, notify: (message: string) => void) {
  const [api, setApi] = useState(localApiSettings)
  const [generating, setGenerating] = useState(false)
  const request = useRef<AbortController | null>(null)
  const { stream, begin, reset } = useStreamParser()
  useEffect(() => () => request.current?.abort(), [])

  async function generate(input: string, action: number, replace: boolean) {
    if (!api || request.current) return
    const previous = chat.messages.at(-1)!
    const base = replace ? branchChat(chat, chat.messages.length - 2, chat.messages[0].parsed.title + ' · 重掷') : chat
    const recipe = replace ? previous.parsed.alchemy : chat.pendingAlchemy
    const batch = recipe ? planBatch(base.variables.cardData, recipe) : undefined
    if (batch === null) return notify('药材不足或物品冲突，请回炼丹房重新配药。')
    const controller = new AbortController()
    request.current = controller
    const { signal } = controller
    setGenerating(true)
    const session = begin(base, input, replace, signal, batch?.before)
    try {
      const library = await loadPromptLibrary()
      signal.throwIfAborted()
      const prompt = assembleChatPrompt(base, input, library, library.worldBook, api.secondary?.enabled, batch?.message, replace)
      const router = createApiRouter(api, { sampling: prompt.sampling, parser: session.parser })
      const reply = await router.generate(prompt.messages, signal, session.progress, prompt.summary)
      await session.finish(reply)
      signal.throwIfAborted()
      const before = base.variables.stats
      const promptInfo = prompt.presetName + ' · 世界书触发 ' + prompt.matchedEntries.length + ' 条 · 历史预算估算 ' + prompt.historyTokens + ' / ' + prompt.historyBudget
      const next = appendAssistantReply(base, Math.max(0, previous.id) + 1, reply.raw,
        { title: input, action, dice: prompt.roll?.value ?? 0, rollLabel: prompt.roll?.label, before, promptInfo }, before, { ...reply, sum: '' }, batch)
      // Keep editable memory out of persistent world variables.
      if (prompt.summary && reply.sum.trim()) next.messages[next.messages.length - 1].memorySummary = reply.sum.trim()
      const warnings = next.messages.at(-1)?.parsed.warnings ?? []
      setGenerating(false)
      const notice = batch ? `炼丹完成 · ${batch.recipe.丹药.名称} ×${batch.recipe.丹药.数量} 已入储物栏。` : ''
      await commit(next, [notice, ...new Set(warnings)].filter(Boolean).join(' ') || '叙事完成。', replace)
    } catch (error) {
      const status = error instanceof Error && /^HTTP \d+$/.test(error.message) ? '（' + error.message + '）' : ''
      if (signal.aborted) notify('已停止生成，本轮未保存。')
      else if (error instanceof DOMException && error.name === 'TimeoutError') notify('接口连续 10 分钟没有返回数据，本轮未保存。')
      else notify('请求失败或响应中断' + status + '，本轮未保存。')
    } finally {
      request.current = null
      setGenerating(false)
      reset()
    }
  }
  return { api, setApi, stream, generating, generate, stop: () => request.current?.abort() }
}
