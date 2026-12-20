import { useState, type CSSProperties } from 'react'

export const fonts = {
  宋体: 'var(--serif)',
  黑体: 'var(--sans)',
  正楷: 'KaiTi, "Kaiti SC", STKaiti, "楷体", "Ma Shan Zheng", var(--serif)',
  毛笔楷书: '"Ma Shan Zheng", var(--serif)',
  行书: '"Zhi Mang Xing", var(--serif)',
}
const key = 'zhutian.reading'
export const min = 14
export const max = 32
export type Reading = { font: keyof typeof fonts; size: number | null }
export const defaults: Reading = { font: '宋体', size: null }

function loadReading(): Reading {
  try {
    const value = JSON.parse(localStorage.getItem(key) || 'null')
    return {
      font: typeof value?.font === 'string' && Object.hasOwn(fonts, value.font) ? value.font : defaults.font,
      size: Number.isInteger(value?.size) && value.size >= min && value.size <= max ? value.size : null,
    }
  } catch { return defaults }
}

export function useReading() {
  const [value, setValue] = useState(loadReading)
  const [temporary, setTemporary] = useState(false)
  const style = {
    '--story-font': fonts[value.font],
    '--story-size': value.size === null ? undefined : value.size + 'px',
  } as CSSProperties
  function change(next: Reading) {
    setValue(next)
    try {
      localStorage.setItem(key, JSON.stringify(next))
      setTemporary(false)
    } catch { setTemporary(true) }
  }
  return { value, temporary, style, change }
}
