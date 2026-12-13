import { Sparkles } from 'lucide-react'
import type { ZhutianGameState } from './gameState'
import './system-profile.css'

type SystemShop = ZhutianGameState['MudShooter的小卖部']

const descriptions: Record<string, string> = {
  黑伤魂系统: '此系统感应残阵、旧器与交锋留下的神魂印记，擅长从零散线索中辨认异动。断剑坪的反刻阵纹便是它能感应的痕迹之一。调查仍需消耗灵力，贸然接触阵眼也可能受伤。',
  千问GO: '此系统擅长梳理证词、旧契与遗物上的线索。向知情人问询可补全记录，追查前可以先从已经确认的线索入手。推演只提供可查证的方向，最后由你决定如何行动。',
  异火系统: '此系统能辨认异火、余烬与命灯留下的灵息，协助分清火源及其变化。追踪逆燃灯芯或命灯熄灭的顺序，可从火势反常之处寻找线索，触碰来历不明的火种仍有风险。',
}

interface SystemProfileProps {
  description?: string
  shop: SystemShop
  busy: boolean
  learnedArt: boolean
  onInspect: (id: string) => void
  onRedeem: (id: string) => void
}

const engravings: Record<string, string> = {
  pill: 'M34 22H46V27H34ZM36 27V33C23 40 24 54 34 58H46C56 54 57 40 44 33V27M34 31H46M30 41Q40 44 50 41M29 51Q40 54 51 51M36 32Q24 28 26 35T36 32Q25 36 23 45M40 44L43 47 40 50 37 47Z',
  iron: 'M26 50L29 32 40 21 48 33 45 51 37 58ZM29 32L37 35 40 21M37 35L48 33M37 35V58M48 37L57 31 56 47 45 56 37 58M48 49L57 31M28 41L22 38 24 50 34 56M51 23V29M48 26H54',
  art: 'M23 26L42 22 57 29V54L39 58 23 51ZM23 47L39 54 57 50M39 54V33L23 26M39 33L57 29M28 31V45M26 33L30 35M26 39L30 41M44 37L52 35V39L44 41ZM44 46L52 44',
  charm: 'M38 20L56 30 41 58 23 48ZM37 25L51 33M35 29L49 37M42 30L37 39 44 38 35 48 35 42 31 43M30 47L39 52M50 27L56 20M51 21L56 20 57 25M27 51Q25 58 20 58M30 52L27 59',
}

function OfferSeal({ id }: { id: string }) {
  return <svg className="offer-seal" viewBox="0 0 80 80" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="40" cy="40" r="36" strokeDasharray="96 7 32 5 52 8" />
    <circle cx="40" cy="40" r="32" opacity=".5" />
    <path d="M8 23Q17 8 33 5M49 75Q64 71 72 56" strokeWidth="2" />
    <path d={engravings[id] ?? 'M40 20L55 40 40 60 25 40Z'} strokeWidth="1.65" />
  </svg>
}

export function SystemProfile({ description, shop, busy, learnedArt, onInspect, onRedeem }: SystemProfileProps) {
  return <div className="system-profile">
    <header className="profile-heading">
      <h3 className="ink-title" id="system-intro-title">系统介绍</h3>
      <span className="profile-volume">卷八</span>
      <div className="system-profile-balance" aria-live="polite" aria-atomic="true">
        <Sparkles size={18} aria-hidden="true" />
        <span>系统点数</span>
        <strong id="system-points-balance">{shop.系统点数}</strong> 源点
      </div>
    </header>
    <div className="profile-scroll" role="region" tabIndex={0} aria-label="系统介绍与兑换">
      <p className="profile-description">{description ?? descriptions[shop.已激活系统] ?? '当前系统已激活，可在行动中积攒源点，并在下方兑换修行补给。'}</p>
      <section aria-labelledby="system-offers-title">
        <h3 className="ink-title" id="system-offers-title">可兑换物品</h3>
        <p className="profile-hint">部分剧情行动可获得源点。兑换前可查看物品详情与限购条件。</p>
        {shop.系统商城.map(offer => {
          const isLearned = offer.id === 'art' && learnedArt
          const label = isLearned ? '已习得' : offer.可兑换 ? '兑换' : '源点不足'
          return <article className="system-profile-offer" key={offer.id} data-offer={offer.id}>
            <OfferSeal id={offer.id} />
            <div className="offer-copy">
              <h4 className="ink-title">{offer.名称}</h4>
              <small>{offer.分类} · {offer.品阶} · {offer.限购}</small>
              <p>{offer.描述}</p>
            </div>
            <footer>
              <strong><b>{offer.价格}</b> 源点</strong>
              <button id={`btn-system-offer-detail-${offer.id}`} onClick={() => onInspect(offer.id)}>查看详情</button>
              <button id={`btn-system-offer-redeem-${offer.id}`} disabled={busy || !offer.可兑换} onClick={() => onRedeem(offer.id)}>{label}</button>
            </footer>
          </article>
        })}
      </section>
    </div>
  </div>
}
