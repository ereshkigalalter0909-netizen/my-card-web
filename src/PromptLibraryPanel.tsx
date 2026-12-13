import { cardBookId } from './card/state'
import { ApiSettingsFields } from './ApiSettingsFields'
import { readApiSettings, saveLocalApi, type ApiSettings } from './sillytavern/api-router'
import { sampling, savePromptSettings } from './sillytavern/library'
import type { ChatPreset } from './sillytavern/importer'
import type { Presets } from './session'
import { resolveOrder } from './sillytavern/prompt-assembler'
import { useEffect, useRef, useState } from 'react'
import type { ChatSession } from './sillytavern/chat'
import { db } from './sillytavern/database'
import { exportLorebook, exportPreset, importLorebook, importPreset } from './sillytavern/importer'
import { assembleChatPrompt, loadPromptLibrary, type PromptLibrary } from './sillytavern/library'
import { isRecord } from './session'

function download(data: unknown, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  link.download = name + '.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

type Props = {
  chat: ChatSession
  draft: string
  config: Presets
  api: ApiSettings | null
  busy: boolean
  onApply: (config: Presets, api: ApiSettings | null) => void
}

const labels: Record<string, string> = {
  main: '主提示词', chatHistory: '对话历史', worldInfoBefore: '前置世界书', worldInfoAfter: '后置世界书',
  charDescription: '角色描述', charPersonality: '角色性格', scenario: '场景', dialogueExamples: '示例对话',
  personaDescription: '玩家设定', jailbreak: '后置提示词',
}

function PresetEditor({ preset, update }: { preset: ChatPreset; update: (preset: ChatPreset) => void }) {
  const { settings } = preset
  const order = resolveOrder(settings)
  const values = sampling(settings)
  const params = [
    ['temperature', '温度', values.temperature ?? 1, 0, 2, .01, 'temp_openai'],
    ['top_p', 'Top P', values.top_p ?? 1, 0, 1, .01, 'top_p_openai'],
    ['openai_max_context', '上下文长度', Number(settings.openai_max_context ?? settings.max_context ?? settings.context_length ?? settings.max_length ?? 4096), 1, 10000000, 1, 'max_context'],
    ['openai_max_tokens', '回复上限', values.max_tokens ?? 2048, 1, 10000000, 1, 'max_tokens'],
    ['frequency_penalty', '频率惩罚', values.frequency_penalty ?? 0, -2, 2, .01, 'freq_pen_openai'],
    ['presence_penalty', '存在惩罚', values.presence_penalty ?? 0, -2, 2, .01, 'pres_pen_openai'],
  ] as const

  function changeOrder(index: number, offset: number) {
    const next = structuredClone(settings)
    const rows = resolveOrder(next)
    if (!offset) rows[index].enabled = !isEnabled(rows[index])
    else rows.splice(index + offset, 0, ...rows.splice(index, 1))
    const groups = Array.isArray(next.prompt_order) ? next.prompt_order.filter(isRecord).filter(g => Array.isArray(g.order)) : []
    const group = groups.find(g => String(g.character_id) === '100001') ?? groups.at(-1)
    if (group) group.order = rows
    else next.prompt_order = rows
    update({ ...preset, settings: next })
  }

  const prompts = Array.isArray(settings.prompts) ? settings.prompts.filter(isRecord) : []
  const prompt = (row: Record<string, unknown>) => prompts.find(p => p.identifier === row.identifier)
  const isEnabled = (row: Record<string, unknown>) => (row.enabled ?? prompt(row)?.enabled) !== false
  return <>
    <div className="sampling-fields">
      {params.map(([key, label, value, min, max, step, alias]) =>
        <label key={key}>{label}<input type="number" name={key} required min={min} max={max} step={step}
          value={settings[key] === '' ? '' : value} onChange={e => {
            const v = e.target.value === '' ? '' : Number(e.target.value)
            update({ ...preset, settings: { ...settings, [key]: v, ...(alias in settings ? { [alias]: v } : {}) } })
          }} /></label>)}
    </div>
    <h3>提示词顺序 <small>prompt_order</small></h3>
    <ol className="prompt-order">{order.map((row, i) => {
      const id = String(row.identifier)
      const title = String(prompt(row)?.name || labels[id] || id)
      return <li key={id + i}>
        <label><input type="checkbox" checked={isEnabled(row)} onChange={() => changeOrder(i, 0)} /> {title}</label>
        <button type="button" aria-label={'上移' + title} disabled={!i} onClick={() => changeOrder(i, -1)}>↑</button>
        <button type="button" aria-label={'下移' + title} disabled={i === order.length - 1} onClick={() => changeOrder(i, 1)}>↓</button>
      </li>
    })}</ol>
  </>
}

export function PromptLibraryPanel({ chat, draft, config, api, busy, onApply }: Props) {
  const [tab, setTab] = useState('接口设置')
  const [enabled, setEnabled] = useState(config.worldBook)
  const [query, setQuery] = useState('')
  const [library, setLibrary] = useState<PromptLibrary>()
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<ReturnType<typeof assembleChatPrompt>>()
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    let current = true
    loadPromptLibrary().then(result => {
      if (current) {
        setLibrary(result)
        setEnabled(result.worldBook)
      }
    })
      .catch(() => setStatus('无法加载世界书和预设，请检查网络、登录状态和浏览器存储。'))
    return () => { current = false }
  }, [])

  async function addFiles(files: File[]) {
    if (!library || !files.length) return
    setLoading(true)
    const next = { ...library, books: [...library.books], presets: [...library.presets], activeLorebookIds: [...library.activeLorebookIds] }
    const failures: string[] = []
    for (const source of files) {
      try {
        const raw: unknown = JSON.parse((await source.text()).replace(/^\uFEFF/, ''))
        if (isRecord(raw) && 'entries' in raw) {
          const book = importLorebook(raw, source.name)
          await db.lorebooks.add(book)
          next.books.push(book)
          next.activeLorebookIds.push(book.id)
        } else {
          const preset = importPreset(raw, source.name)
          await db.presets.add(preset)
          next.presets.push(preset)
          next.activePresetId = preset.id
        }
      } catch { failures.push(source.name) }
    }
    setLibrary(next)
    setPreview(undefined)
    setStatus('已导入 ' + (files.length - failures.length) + ' 份，应用后生效。' +
      (failures.length ? '未能导入 ' + failures.join('、') : ''))
    setLoading(false)
  }

  function updatePreset(next: ChatPreset) {
    if (!library) return
    setLibrary({ ...library, presets: library.presets.map(p => p.id === next.id ? { ...next, updatedAt: Date.now() } : p) })
    setPreview(undefined)
  }

  async function apply(form: HTMLFormElement) {
    if (!library || busy || loading) return
    let nextApi: ApiSettings | null
    try { nextApi = readApiSettings(new FormData(form)) }
    catch (error) {
      setTab('接口设置')
      setStatus(error instanceof TypeError ? '请填写完整的 Base URL，包含 https:// 或 http://。' : (error as Error).message)
      return
    }
    if (form.querySelector('.sampling-fields input:invalid')) {
      setTab('叙事预设')
      setStatus('请检查参数范围并补全数值。')
      return
    }
    setLoading(true)
    try {
      const next = { ...config, worldBook: enabled }
      await savePromptSettings(next, library)
      saveLocalApi(nextApi)
      onApply(next, nextApi)
      setStatus('配置已保存并应用。')
    } catch {
      setStatus('保存失败，请检查浏览器的本地存储权限和剩余空间。')
    } finally { setLoading(false) }
  }

  const selected = library?.presets.find(row => row.id === library.activePresetId)
  return <form className="parameters prompt-library" noValidate onChange={() => setStatus('')} onSubmit={e => { e.preventDefault(); void apply(e.currentTarget) }}>
    <nav aria-label="天机设置" className="library-tabs">
      {['接口设置', '世界书', '叙事预设'].map(label => <button key={label} type="button" aria-pressed={tab === label}
        onClick={() => { setTab(label); setPreview(undefined) }}>{label}</button>)}
    </nav>
    <section hidden={tab !== '接口设置'} onChange={() => setPreview(undefined)}>
      <ApiSettingsFields settings={api} />
    </section>
    <div hidden={tab === '接口设置'} className="slot">
      <small>SillyTavern 世界书或预设 JSON</small>
      <button type="button" disabled={loading || !library} onClick={() => file.current?.click()}>导入文件</button>
      <input ref={file} id="input-st-files" type="file" hidden multiple accept=".json,application/json" onChange={e => {
        const files = Array.from(e.currentTarget.files ?? [])
        e.currentTarget.value = ''
        void addFiles(files)
      }} />
    </div>
    {library && selected && <>
      <section hidden={tab !== '世界书'}>
        <label className="checkbox"><input name="worldBook" type="checkbox" checked={enabled}
          onChange={e => { setEnabled(e.target.checked); setPreview(undefined) }} />启用世界书匹配</label>
        <p className="muted">内置书按开局难度匹配，仅使用兼容的文本条目。可勾选多本世界书同时生效。</p>
        <input className="book-search" type="search" aria-label="搜索世界书条目" placeholder="搜索标题、关键词或内容" value={query} onChange={e => setQuery(e.target.value)} />
        {library.books.map(book => <div key={book.id}>
          <div className="slot">
            <label className="checkbox">
              <input type="checkbox" name="activeLorebookIds" value={book.id} disabled={loading || !enabled}
                checked={library.activeLorebookIds.includes(book.id)} onChange={e => {
                  const ids = library.activeLorebookIds
                  setLibrary({ ...library, activeLorebookIds: e.target.checked ? [...ids, book.id] : ids.filter(id => id !== book.id) })
                  setPreview(undefined)
                }} />
              {book.name} · {book.entries.length} 条
            </label>
            <button type="button" onClick={() => download(exportLorebook(book), book.name)}>导出</button>
            {book.id !== cardBookId && <button type="button" disabled={loading} onClick={async () => {
              if (!window.confirm('从浏览器中删除《' + book.name + '》？')) return
              setLoading(true)
              try {
                await db.lorebooks.delete(book.id)
                setLibrary({ ...library, books: library.books.filter(b => b !== book), activeLorebookIds: library.activeLorebookIds.filter(id => id !== book.id) })
                setPreview(undefined)
              } catch { setStatus('删除失败。') } finally { setLoading(false) }
            }}>删除</button>}
          </div>
          <details className="book-entries"><summary>查看条目</summary>
            <div>{book.entries.filter(row => [row.comment, row.key, row.content].join(' ').toLowerCase().includes(query.trim().toLowerCase())).map((row,i) =>
              <details key={String(row.uid) + i}><summary>{String(row.comment || row.key || row.uid)} · {row.disable ? '禁用' : row.constant ? '常驻' : '匹配'}</summary>
                <p>{row.content}</p></details>)}</div>
          </details>
        </div>)}
      </section>
      <section hidden={tab !== '叙事预设'}>
        <div className="slot">
          <select aria-label="叙事预设" name="activePresetId" value={selected.id} disabled={loading}
            onChange={e => { setLibrary({ ...library, activePresetId: e.target.value }); setPreview(undefined) }}>
            {library.presets.map(row => <option key={row.id} value={row.id}>{row.name}</option>)}
          </select>
          <button type="button" onClick={() => download(exportPreset(selected), selected.name)}>导出预设</button>
        </div>
        <PresetEditor preset={selected} update={updatePreset} />
      </section>
    </>}
    {status && <p role="status">{status}</p>}
    <div className="modal-actions">
      <button type="button" id="btn-preview-prompt" disabled={loading || !library}
        onClick={e => {
          const split = new FormData(e.currentTarget.form!).has('split')
          if (library) setPreview(preview ? undefined : assembleChatPrompt(chat, draft, library, enabled, split))
        }}>{preview ? '收起提示词' : '预览提示词'}</button>
      <button id="btn-apply-preset" type="submit" disabled={busy || loading || !library} className="primary">保存并应用</button>
    </div>
    {preview && <div className="preview">
      <strong>触发 {preview.matchedEntries.length} 条 · 历史预算估算 {preview.historyTokens} / {preview.historyBudget}</strong>
      <ol>{preview.messages.map((m, i) => <li key={i}><small>{m.role}</small><p>{m.content}</p></li>)}</ol>
    </div>}
  </form>
}
