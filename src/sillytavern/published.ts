import { useEffect, useSyncExternalStore } from 'react'
import type { LorebookEntry } from './importer'

interface Release { revision: string; version: number; entries: LorebookEntry[] }
let current: Release | undefined
let pending: Promise<Release | undefined> | undefined
let portraits = new Map<string, string>()
const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}
const snapshot = () => portraits

async function refresh() {
  const response = await fetch('/api/world?revision=' + (current?.revision ?? ''), { cache: 'no-store', signal: AbortSignal.timeout(12000) })
  if (response.status === 304) return current
  if (!response.ok) throw Error('无法加载已发布世界书')
  const next: Release | undefined = response.status === 204 ? undefined : await response.json()
  if (next?.revision !== current?.revision) {
    current = next
    portraits = new Map()
    for (const e of next?.entries ?? []) {
      if (e.character && e.portrait && !e.disable) portraits.set(e.character.trim(), '/api/world/portrait/' + e.portrait)
    }
    listeners.forEach(listener => listener())
  }
  return current
}

export function publishedWorld() {
  pending ??= refresh().finally(() => { pending = undefined })
  return pending
}

export function usePublishedPortraits(refreshOnMount = true) {
  useEffect(() => {
    if (refreshOnMount) void publishedWorld().catch(() => undefined)
  }, [refreshOnMount])
  return useSyncExternalStore(subscribe, snapshot)
}
