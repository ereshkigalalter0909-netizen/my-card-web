import { memo, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Search } from 'lucide-react'
import type { Lorebook } from './sillytavern/importer'
import './lore-reader.css'
import { forDifficulty } from './dice'
import { cardBookId } from './card/state'
import type { DifficultyLevel } from './session'

function highlight(text: string, term: string) {
  if (!term) return text
  const parts = text.split(new RegExp('(' + term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')', 'ig'))
  return parts.map((part, i) => i % 2 ? <mark key={i}>{part}</mark> : part)
}

export const LoreReader = memo(function LoreReader({ books, difficulty }: { books: Lorebook[]; difficulty: DifficultyLevel }) {
  const article = useRef<HTMLElement>(null)
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('全部')
  const [choice, setChoice] = useState('')
  const term = query.trim().toLowerCase()
  const rows = useMemo(() => books.flatMap(book => (book.id === cardBookId ? forDifficulty(book.entries, difficulty) : book.entries).map((entry, index) => {
    const title = String(entry.comment || String(entry.key ?? '') || '条目 ' + (entry.uid ?? index + 1))
    const keys = [entry.key, entry.keysecondary].flat().filter(Boolean).join('、')
    const folder = typeof entry.folder === 'string' ? entry.folder : ''
    const body = entry.content ?? ''
    return {
      id: book.id + ':' + index, book: book.name, title, keys, folder, body,
      mode: entry.disable ? '禁用' : entry.constant ? '常驻' : '关键词',
      search: [title, keys, folder, body].join('\n').toLowerCase(),
    }
  })), [books, difficulty])
  const results = rows.filter(row => (filter === '全部' || filter === row.mode) && row.search.includes(term))
  const current = results.find(row => row.id === choice) ?? results[0]
  useLayoutEffect(() => {
    const pane = article.current
    const hit = pane?.querySelector('mark')
    if (!pane || !hit || !pane.clientHeight) return
    const offset = hit.getBoundingClientRect().top - pane.getBoundingClientRect().top
    if (offset > pane.clientHeight - 48) pane.scrollTop += offset - pane.clientHeight / 3
  }, [current, choice, term])
  return <div className="lore-reader">
    <div className="lore-tools">
      <label><Search size={16} aria-hidden="true" />
        <input type="search" aria-label="搜索世界书条目" placeholder="搜索标题、关键词或正文" value={query}
          onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }}
          onChange={e => { setQuery(e.target.value); setChoice('') }} />
      </label>
      <select aria-label="筛选条目状态" value={filter} onChange={e => { setFilter(e.target.value); setChoice('') }}>
        <option value="全部">全部状态</option><option>常驻</option><option>关键词</option><option>禁用</option>
      </select>
    </div>
    <div className="lore-pages" data-reading={!!choice && current?.id === choice}>
      <div className="lore-index">
        <header><BookOpen size={15} />条目目录 <small aria-live="polite">{results.length} / {rows.length}</small></header>
        <div key={filter + ':' + term}>
          {results.map(row => <button key={row.id} type="button" aria-current={row === current}
            onClick={() => setChoice(row.id)}>
            <span>{highlight(row.title, term)}{books.length > 1 && <small>{row.book}</small>}</span>
            <small data-mode={row.mode}>{row.mode}</small>
          </button>)}
        </div>
      </div>
      {current ? <article ref={article} key={current.id + ':' + term} tabIndex={0} aria-label="条目正文">
        <button type="button" className="lore-back" onClick={() => setChoice('')}><ArrowLeft size={15}/>返回目录</button>
        <small>{current.mode} · {current.body.length.toLocaleString()} 字符</small>
        <h3>{highlight(current.title, term)}</h3>
        {current.folder && <small>目录 · {highlight(current.folder, term)}</small>}
        {current.keys && <div className="lore-keys">关键词 · {highlight(current.keys, term)}</div>}
        <p>{highlight(current.body, term) || '这条设定暂无正文。'}</p>
      </article> : <div className="lore-empty">未找到符合条件的条目
        <button type="button" onClick={() => { setQuery(''); setFilter('全部'); setChoice('') }}>清除筛选</button>
      </div>}
    </div>
  </div>
})
