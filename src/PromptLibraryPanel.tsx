import { booksForIdentity } from './identity'
import { cardBookId, wavePresetId } from './card/state'
import { ContextMonitor } from './ContextMonitor'
import { ApiSettingsFields } from './ApiSettingsFields'
import { readApiSettings, saveLocalApi, type ApiSettings } from './sillytavern/api-router'
import { sampling, savePromptSettings } from './sillytavern/library'
import type { ChatPreset } from './sillytavern/importer'
import type { Presets } from './session'
import { resolveOrder } from './sillytavern/prompt-assembler'
import { waveOptions, waveRequest } from './sillytavern/wave-tools'
import { chooseWaveOption, waveNarrative } from './sillytavern/wave-narrative'
import { customStyleId, customStyleText, selectWaveStyle, setCustomStyleText, waveStyles } from './sillytavern/wave-style'
import { Feather } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import type { ChatSession } from './sillytavern/chat'
import { db } from './sillytavern/database'
import { LoreReader } from './LoreReader'
import { exportPreset, importLorebook, importPreset } from './sillytavern/importer'
import { prepareChatPrompt, loadPromptLibrary, type PromptLibrary } from './sillytavern/library'
import { isRecord } from './session'

function download(data: unknown, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  link.download = name + '.json'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

type Props = {
  reading: React.ReactNode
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
  const styles = waveStyles(settings, order)
  const activeStyles = styles.filter(style => style.enabled)
  const styleId = activeStyles.length > 1 ? 'multiple' : activeStyles[0]?.id ?? ''
  const customText = styleId === customStyleId ? customStyleText(settings) : undefined
  const chooseStyle = (id: string) => update({ ...preset, settings: selectWaveStyle(settings, id) })
  const values = sampling(settings)
  const wave = waveOptions(settings)
  const params = [
    ['temperature', '温度', values.temperature ?? 1, 0, 2, .01, 'temp_openai'],
    ['top_p', 'Top P', values.top_p ?? 1, 0, 1, .01, 'top_p_openai'],
    ['openai_max_context', '上下文长度', Number(settings.openai_max_context ?? settings.max_context ?? settings.context_length ?? settings.max_length ?? 4096), 1, 10000000, 1, 'max_context'],
    ['openai_max_tokens', '回复上限', values.max_tokens ?? 2048, 1, 10000000, 1, 'max_tokens'],
    ['frequency_penalty', '频率惩罚', values.frequency_penalty ?? 0, -2, 2, .01, 'freq_pen_openai'],
    ['presence_penalty', '存在惩罚', values.presence_penalty ?? 0, -2, 2, .01, 'pres_pen_openai'],
  ] as const

  function changeOrder(index: number, offset: number) {
    const style = styles.find(s => s.id === order[index].identifier)
    if (!offset && style) {
      chooseStyle(style.enabled && activeStyles.length === 1 ? '' : style.id)
      return
    }
    const next = structuredClone(settings)
    const rows = resolveOrder(next)
    if (!offset && flags.has(String(rows[index].identifier))) {
      chooseWaveOption(rows, String(rows[index].identifier), !isEnabled(rows[index]))
      update({ ...preset, settings: next })
      return
    }
    if (!offset) rows[index].enabled = !isEnabled(rows[index])
    else rows.splice(index + offset, 0, ...rows.splice(index, 1))
    const groups = Array.isArray(next.prompt_order) ? next.prompt_order.filter(isRecord).filter(g => Array.isArray(g.order)) : []
    const group = groups.find(g => String(g.character_id) === '100001') ?? groups.at(-1)
    if (group) group.order = rows
    else next.prompt_order = rows
    update({ ...preset, settings: next })
  }

  const prompts = Array.isArray(settings.prompts) ? settings.prompts.filter(isRecord) : []
  const definitions = new Map(prompts.map(p => [p.identifier, p]))
  const { flags, groups, blocked, stream, switches, prose } = waveNarrative(order, definitions)
  const isEnabled = (row: Record<string, unknown>) => (flags.get(String(row.identifier)) ?? row.enabled ?? definitions.get(row.identifier)?.enabled) !== false
  const changeOption = (id: string) => changeOrder(order.findIndex(row => row.identifier === id), 0)
  const renderSwitch = ([id, name, hint]: string[]) => <label key={id} className="wave-switch">
    <input type="checkbox" aria-label={name} checked={flags.get(id)} onChange={() => changeOption(id)} />
    <span>{name}<small>{hint}</small></span>
  </label>
  return <>
    {styles.length > 0 && <section className="writing-style">
      <label htmlFor="writing-style"><Feather size={17} aria-hidden="true" />文风</label>
      <select id="writing-style" value={styleId} onChange={e => chooseStyle(e.target.value)}>
        {styleId === 'multiple' && <option disabled value="multiple">已启用多种文风，请选择一种</option>}
        <option value="">不指定文风</option>
        {styles.map(style => <option key={style.id} value={style.id}>{style.name}</option>)}
      </select>
      {customText !== undefined && <textarea id="custom-writing-style" aria-label="自定笔调" rows={4}
        placeholder="例如，用第三人称写，少用旁白，多用神态和动作表现人物的心思。"
        value={customText} onChange={e => update({ ...preset, settings: setCustomStyleText(settings, e.target.value) })} />}
      <small>{customText !== undefined && '请用纯文字描述笔调，双花括号会转为全角。'}保存后从下一轮生效，已生成的正文保持不变。</small>
    </section>}
    {!!(groups.length || switches.length) && <section className="wave-narrative">
      <h3>叙事变化</h3>
      {switches.map(renderSwitch)}
      <div className="wave-choices">
        {groups.map(({ key, label, value, locked, options }) => <label key={key}>
          {label}
          <select aria-label={label} value={value} disabled={locked} onChange={e => changeOption(e.target.value)}>
            {!value && <option value="" disabled>未启用</option>}
            {options.map(({ id, name }) => <option key={id} value={id} disabled={blocked.has(id)}>{name}</option>)}
          </select>
        </label>)}
      </div>
      <small>局势只影响叙事，存档难度和骰子判定保持不变。</small>
      {stream && <small role="status">意识流固定为第一人称和黑箱，暂时停用「全是对话」。换回其他文风可恢复原设置。</small>}
      {flags.get('wave-person-omniscient') && flags.get('wave-mind-blackbox') &&
        <small role="status">上帝视角优先于黑箱，叙述者仍可揭示人物心理。</small>}
      {prose.length > 0 && <details>
        <summary>人物与措辞</summary>
        <div className="wave-choices">{prose.map(renderSwitch)}</div>
      </details>}
    </section>}
    <div className="sampling-fields">
      {params.map(([key, label, value, min, max, step, alias]) =>
        <label key={key}>{label}<input type="number" name={key} required min={min} max={max} step={step}
          value={settings[key] === '' ? '' : value} onChange={e => {
            const v = e.target.value === '' ? '' : Number(e.target.value)
            update({ ...preset, settings: { ...settings, [key]: v, ...(alias in settings ? { [alias]: v } : {}) } })
          }} /></label>)}
    </div>
    <section className="wave-settings">
      <h3>世界运行引擎</h3>
      <label><input type="checkbox" checked={(settings.web_context_engine ?? preset.id === wavePresetId) === true}
        onChange={e=>update({...preset,settings:{...settings,web_context_engine:e.target.checked}})}/> 按场景精简上下文</label>
      <small>内置世界书启用时，根据当前行动与在场人物选取规则，完整保留已加载的人物设定。分离模式下，次接口仅接收变量更新所需资料与近期剧情。</small>
    </section>
    {wave && <section className="wave-settings">
      <h3>浪潮工具</h3>
      <label><input type="checkbox" checked={wave.reference}
        onChange={e=>update({...preset,settings:{...settings,function_calling:e.target.checked}})}/> 资料工具</label>
      <small>将资料区的世界书和历史随工具说明发送。模型主动索取时会多请求一次。</small>
      <label><input type="checkbox" checked={wave.output}
        onChange={e=>update({...preset,settings:{...settings,wave_output:e.target.checked}})}/> 正文输出工具</label>
      <small>收到完整参数后显示正文，兼容 actual_content 和 response_body 两种返回格式。若渠道忽略工具，请关闭这两项。</small>
    </section>}
    <details className="prompt-sequence">
    <summary>提示词顺序 <small>（{order.length} 项）</small></summary>
    <ol className="prompt-order">{order.map((row, i) => {
      const id = String(row.identifier)
      const title = String(definitions.get(id)?.name || labels[id] || id)
      return <li key={id + i}>
        <label><input type="checkbox" disabled={blocked.has(id) || groups.some(g => g.value === id)}
          checked={isEnabled(row)} onChange={() => changeOrder(i, 0)} /> {title}</label>
        <button type="button" aria-label={'上移' + title} disabled={!i} onClick={() => changeOrder(i, -1)}>↑</button>
        <button type="button" aria-label={'下移' + title} disabled={i === order.length - 1} onClick={() => changeOrder(i, 1)}>↓</button>
      </li>
    })}</ol>
    </details>
  </>
}

export function PromptLibraryPanel({ chat, draft, config, api, busy, onApply, reading }: Props) {
  const [tab, setTab] = useState('接口设置')
  const [enabled, setEnabled] = useState(config.worldBook)
  const [library, setLibrary] = useState<PromptLibrary>()
  const [status, setStatus] = useState('')
  const [loading, setLoading] = useState(false)
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof prepareChatPrompt>>>()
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

  function checkStyle(form: HTMLFormElement) {
    const field = form.querySelector<HTMLTextAreaElement>('#custom-writing-style')
    if (!field || field.value.trim()) return true
    setTab('叙事预设')
    setStatus('请填写自定笔调，或选择其他文风。')
    requestAnimationFrame(() => field.focus())
    return false
  }

  async function apply(form: HTMLFormElement) {
    if (!library || busy || loading) return
    if (!checkStyle(form)) return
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
  const plan = preview && waveRequest(preview.messages, preview.wave)
  return <form className="parameters prompt-library" noValidate onChange={() => setStatus('')} onSubmit={e => { e.preventDefault(); void apply(e.currentTarget) }}>
    <nav aria-label="天机设置" className="library-tabs">
      {['接口设置', '世界书', '叙事预设', '阅读设置'].map(label => <button key={label} type="button" aria-pressed={tab === label}
        onClick={() => { setTab(label); setPreview(undefined) }}>{label}</button>)}
    </nav>
    {tab === '阅读设置' && reading}
    <section hidden={tab !== '接口设置'} onChange={() => setPreview(undefined)}>
      <ApiSettingsFields settings={api} />
    </section>
    <div hidden={tab !== '叙事预设'} className="slot">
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
        <div className="lore-heading">
          <label className="checkbox"><input name="worldBook" type="checkbox" checked={enabled}
          onChange={e => { setEnabled(e.target.checked); setPreview(undefined) }} />启用世界书匹配</label>
          <button type="button" disabled={loading} onClick={() => file.current?.click()}>导入文件</button>
        </div>
        <p className="muted">可同时勾选多本书。内置书启用后，CoT 与骰子按当前存档匹配。当前为{chat.variables.difficulty === '简单' ? '简单（宝宝模式） · 固定大成功' : chat.variables.difficulty + ' · 自适应判定'}。</p>
        {library.books.map(book => <div key={book.id} className="lore-volume">
            <label className="checkbox">
              <input type="checkbox" name="activeLorebookIds" value={book.id} disabled={loading || !enabled}
                checked={library.activeLorebookIds.includes(book.id)} onChange={e => {
                  const ids = library.activeLorebookIds
                  setLibrary({ ...library, activeLorebookIds: e.target.checked ? [...ids, book.id] : ids.filter(id => id !== book.id) })
                  setPreview(undefined)
                }} />
              {book.name} · {book.entries.length} 条
            </label>
            {book.id !== cardBookId && <button type="button" disabled={loading} onClick={async () => {
              if (!window.confirm('从浏览器中删除《' + book.name + '》？')) return
              setLoading(true)
              try {
                await db.lorebooks.delete(book.id)
                setLibrary({ ...library, books: library.books.filter(b => b !== book), activeLorebookIds: library.activeLorebookIds.filter(id => id !== book.id) })
                setPreview(undefined)
              } catch { setStatus('删除失败。') } finally { setLoading(false) }
            }}>删除</button>}
        </div>)}
        <LoreReader books={booksForIdentity(library.books, cardBookId, chat.identity)} difficulty={chat.variables.difficulty} />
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
    {tab !== '阅读设置' && status && <p role="status">{status}</p>}
    <div className="modal-actions" hidden={tab === '阅读设置'}>
      <button type="button" id="btn-preview-prompt" disabled={loading || !library}
        onClick={async e => {
          if (!checkStyle(e.currentTarget.form!)) return
          const split = new FormData(e.currentTarget.form!).has('split')
          try {
            if (library) setPreview(preview ? undefined : await prepareChatPrompt(chat, draft, library, enabled, split))
          } catch { setStatus('世界书脚本执行失败或超时') }
        }}>{preview ? '收起提示词' : '预览提示词'}</button>
      <button id="btn-apply-preset" type="submit" disabled={busy || loading || !library} className="primary">保存并应用</button>
    </div>
    {preview && plan && <div className="preview">
      <strong>触发 {preview.matchedEntries.length} 条 · 提示词共 {preview.promptChars.toLocaleString()} 字符 · 历史预算估算 {preview.historyTokens} / {preview.historyBudget}</strong>
      <p>{preview.scriptInfo}</p>
      <ContextMonitor report={preview.contextReport} expanded/>
      {preview.scriptErrors.map((e,i)=><p role="status" key={i}>{e}</p>)}
      {preview.contextWarning && <p role="status">{preview.contextWarning}</p>}
      {plan.warning && <p role="status">{plan.warning}</p>}
      {plan.count > 0 && <details><summary>资料工具 · {plan.count} 条消息</summary><p>{plan.material}</p></details>}
      {preview.wave?.output && <p>正文输出工具 · actual_content</p>}
      <ol>{plan.messages.map((m, i) => <li key={i}><small>{m.role}</small><p>{m.content}</p></li>)}</ol>
    </div>}
  </form>
}
