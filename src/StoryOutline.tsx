import { useEffect, useState } from 'react'
import { outline, routes } from './identity'
import { activeBook } from './sillytavern/library'

export function StoryOutline({name}: {name: string}) {
  const [text, setText] = useState<string>()
  const [attempt, retry] = useState(0)
  useEffect(() => {
    let active = true
    activeBook().then(book => {
      const source = book.entries.find(entry => outline(entry) === routes[1])?.content ?? ''
      // Only display prose. Never run world-book templates during character creation.
      if (active) setText(source.replace(/<%[\s\S]*?(?:%>|$)/g, '').trim())
    }).catch(() => { if (active) setText('') })
    return () => { active = false }
  }, [attempt])

  return <section className="story-outline" aria-label="故事背景共用正文">
    <h3>苍玄界 · 前尘旧事</h3>
    <div tabIndex={0} role="region" aria-label="世界背景正文">
      {text === undefined ? <p role="status">正在展开卷册…</p> : !text ?
        <p role="status">暂时无法读取新剧情大纲。<button type="button" className="identity-clear"
          onClick={() => { setText(undefined); retry(attempt + 1) }}>重新加载</button></p> :
        text.split(/\r?\n/).map((line, index) => {
          const row = line.trim()
          if (!row) return null
          if (!row.startsWith('-') && /[:：]$/.test(row)) return <h4 key={index}>{row.slice(0,-1)}</h4>
          return <p key={index}>{row.replace(/^-\s+/, '').split(/\*\*(.+?)\*\*/g).map((part,i) => {
            const value = part.replace(/{{user}}/gi, () => name)
            return i % 2 ? <strong key={i}>{value}</strong> : value
          })}</p>
        })}
    </div>
  </section>
}
