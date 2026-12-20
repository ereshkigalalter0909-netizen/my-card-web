import { useState, type ReactNode } from 'react'
import { itemKey, type Section } from './catalog'
import illustrations from './card/item-art.json'

const urls: Record<string, string> = illustrations
const sheets = {
  灵药鉴赏:{file:'medicines',names:['凝露草','青灵芝','赤血参','回灵丹','小还元丹','九转仙丹']},
  功法鉴赏:{file:'manuals',names:['天命蚕丝','九幽玄天神功','归息篇','太清大黄庭','太和天罡符箓']},
}

type Props = { kind: Section; name: string; fallback: (failed: boolean) => ReactNode }

export function ItemIllustration({ kind, name, fallback }: Props) {
  const [failedUrl, setFailedUrl] = useState('')
  const url = urls[itemKey({kind, name})]?.trim()
  if (url && url !== failedUrl) {
    return <img src={url} alt={name} loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedUrl(url)} />
  }
  const sheet = kind === '灵药鉴赏' || kind === '功法鉴赏' ? sheets[kind] : undefined
  const index = sheet?.names.indexOf(name) ?? -1
  if (sheet && index >= 0) {
    return <span role="img" aria-label={name} style={{
      backgroundImage: 'url(/ornaments/codex-' + sheet.file + '.webp)',
      backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 100 + '%',
    }} />
  }
  return fallback(!!url)
}
