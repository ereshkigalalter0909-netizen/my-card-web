import { useState } from 'react'
import { ContextMonitor } from './ContextMonitor'
import { FlaskConical, ImagePlus } from 'lucide-react'
import { card, cardBookId, wavePresetId, wavePresetName } from './card/state'
import { difficulties, type DifficultyLevel } from './session'
import { createCardChat } from './sillytavern/chat'
import { prepareChatPrompt } from './sillytavern/library'
import type { LorebookEntry } from './sillytavern/importer'
import rawPreset from './card/preset.json?raw'

export type Row = LorebookEntry & { uid: number; comment: string; content: string; key: string[]; keysecondary: string[] }
type Props = { row: Row; patch: (value: Partial<Row>) => void }

const flags = [
  ['caseSensitive','区分大小写'], ['matchWholeWords','全词匹配'],
  ['excludeRecursion','不被递归触发'], ['preventRecursion','不触发后续递归'],
] as const
const preset = { id: wavePresetId, name: wavePresetName, updatedAt: 0, settings: JSON.parse(rawPreset) }
const book = { id: cardBookId, name: card.bookName, updatedAt: 0 }

export function TriggerFields({ row, patch }: Props) {
  const difficulty = /^(简单|困难|真实修仙|恶仙)难度|^宝宝难度cot|^cot\s*2\s*(全员恶仙|真实难度专属)/i.test(row.comment)
  return <>
    {difficulty ? <p className="we-warning">该条目按开局难度自动启用。修改标题前缀会影响匹配。</p> :
      /<%|<script|==UserScript==|<UpdateVariable>|\{\{(?:setvar|setglobalvar|getvar)::/i.test(row.content) &&
      <p>内置世界书模板在发送前隔离执行，回复完成事件在生成成功后运行。测试预览不会写入存档。</p>}
    <div className="we-pair">
      <label>触发方式<select value={row.constant ? 'always' : 'search'} onChange={e => patch({ constant: e.target.value === 'always' })}>
        <option value="search">关键词匹配</option><option value="always">常驻</option>
      </select></label>
      <label>触发概率 (%)<input type="number" min="0" max="100" value={row.useProbability === false ? 100 : row.probability ?? 100}
        onChange={e => patch({ probability: Number(e.target.value), useProbability: true })} /></label>
    </div>
    {!row.constant && <>
      <label>主关键词<input placeholder="多个词用逗号分隔" value={row.key.join(',')} onChange={e => patch({ key: e.target.value.split(/[,，]/) })} /></label>
      <label>副关键词<input placeholder="选填" value={row.keysecondary.join(',')} onChange={e => patch({ keysecondary: e.target.value.split(/[,，]/), selective: true })} /></label>
      <label>副词条件<select value={row.selective === false ? -1 : Number(row.selectiveLogic ?? 0)}
        onChange={e => patch({ selective: e.target.value !== '-1', selectiveLogic: Math.max(0, Number(e.target.value)) })}>
        <option value="-1">忽略副词</option><option value="0">至少匹配一个</option><option value="3">全部匹配</option>
        <option value="1">至少一个未匹配</option><option value="2">全部未匹配</option>
      </select></label>
    </>}
    <div className="we-pair">
      <label>注入位置<select value={row.position ?? 0} onChange={e => patch({ position: Number(e.target.value) })}>
        <option value="0">前置世界书</option><option value="1">后置世界书</option><option value="4">指定深度</option>
      </select></label>
      <label>插入顺序<input type="number" min="0" value={row.order ?? 100} onChange={e => patch({ order: Number(e.target.value) })}/></label>
      <label>注入深度<input disabled={row.position !== 4} type="number" min="0" value={row.depth ?? 4} onChange={e => patch({ depth: Number(e.target.value) })}/></label>
      <label>历史扫描条数<input type="number" min="0" placeholder="全部" value={row.scanDepth ?? ''} onChange={e => patch({ scanDepth: e.target.value === '' ? null : Number(e.target.value) })}/></label>
    </div>
    <div className="we-checks">{flags.map(([key,label]) => <label key={key}>
      <input type="checkbox" checked={!!row[key]} onChange={e => patch({ [key]: e.target.checked })}/>{label}
    </label>)}</div>
  </>
}

export function PortraitFields({ row, patch, upload }: Props & { upload: (file: File) => void }) {
  return <>
    <label>在场角色姓名<input maxLength={80} value={row.character ?? ''} placeholder="与角色面板中的姓名一致" onChange={e => patch({ character: e.target.value })}/></label>
    {row.portrait && <img className="we-portrait" src={'/api/world/portrait/' + row.portrait} alt="角色立绘预览" />}
    <label className="we-upload"><ImagePlus size={22}/>{row.portrait ? '更换立绘' : '上传立绘'}
      <small>PNG、JPG、WebP · 最大 12 MB</small>
      <input aria-label="上传立绘" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) upload(file)
      }}/>
    </label>
    {row.portrait && <button onClick={() => patch({ portrait: undefined })}>解除绑定</button>}
    <p>条目启用并发布后，角色在场时按姓名展示立绘。玩家自己上传的图片优先。</p>
  </>
}

export function WorldPreview({ entries, row, select }: { entries: Row[]; row: Row; select: (id: number) => void }) {
  const [opening, setOpening] = useState(0)
  const [difficulty, setDifficulty] = useState<DifficultyLevel>('简单')
  const [input, setInput] = useState(row.key[0] ?? '')
  const [result, setResult] = useState<{ source: Row[]; prompt: Awaited<ReturnType<typeof prepareChatPrompt>> }>()
  const prompt = result?.source === entries ? result.prompt : undefined
  const [error,setError] = useState('')
  async function run() {
    setError('')
    const chat = createCardChat(opening, difficulty, '听雪客')
    const prompt = await prepareChatPrompt(chat, input, {
      presets: [preset], activePresetId: wavePresetId, activeLorebookIds: [cardBookId],
      books: [{ ...book, entries }], worldBook: true,
    })
    setResult({ source: entries, prompt })
  }
  return <>
    <p>使用当前草稿与内置预设「我即浪潮」模拟开局，不消耗 API 额度。</p>
    <div className="we-pair">
      <label>开局<select value={opening} onChange={e => { setOpening(Number(e.target.value)); setResult(undefined) }}>
        {card.stories.map((s,i) => <option key={i} value={i}>{s.title}</option>)}
      </select></label>
      <label>难度<select value={difficulty} onChange={e => { setDifficulty(e.target.value as DifficultyLevel); setResult(undefined) }}>
        {difficulties.map(d => <option key={d}>{d}</option>)}
      </select></label>
    </div>
    <label>模拟输入<textarea value={input} rows={3} onChange={e => { setInput(e.target.value); setResult(undefined) }} /></label>
    <button className="we-gold" onClick={()=>run().catch(()=>{setResult(undefined); setError('脚本执行失败或超时')})}><FlaskConical size={16}/>测试触发</button>
    {error && <p role="alert">{error}</p>}
    {prompt && <>
      <p>{prompt.scriptInfo}</p>
      <ContextMonitor report={prompt.contextReport}/>
      {prompt.scriptErrors.map((e,i)=><p className="we-warning" key={i}>{e}</p>)}
      <strong>触发 {prompt.matchedEntries.length} 条 · 当前条目{prompt.matchedEntries.some(m => m.entry.uid === row.uid) ? '已命中' : '未命中'} · 提示词共 {prompt.promptChars.toLocaleString()} 字符</strong>
      {prompt.contextWarning && <p className="we-warning">{prompt.contextWarning}</p>}
      <details><summary>查看完整提示词</summary>{prompt.messages.map((m,i) => <details key={i}>
        <summary>{m.role} · {m.content.slice(0,24)}…</summary><pre>{m.content}</pre>
      </details>)}</details>
      <div className="we-hits">{prompt.matchedEntries.map(({entry, matchedKeywords, depth}) =>
        <button key={entry.uid} onClick={() => select(Number(entry.uid))}>{String(entry.comment)}
          <small>{entry.constant ? '常驻' : matchedKeywords.join('、')} · 第 {depth + 1} 轮</small>
        </button>)}</div>
    </>}
  </>
}
