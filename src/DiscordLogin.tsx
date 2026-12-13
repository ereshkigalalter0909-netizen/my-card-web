import { useEffect, useState } from 'react'
import { ArrowRight } from 'lucide-react'
import { EntryFrame } from './EntryFrame'
import { CloudThunderFrame } from './ImperialMotifs'
import { useInkTransition } from './useInkTransition'

const notices: Record<string, string> = {
  member: '此账号尚未加入类脑服务器。加入其中任意一个后，请重新登录。',
  expired: '授权已失效，请重新登录。',
  cancelled: '已取消 Discord 授权。',
  config: '本站的 Discord 登录尚未配置完成，请联系站长检查应用凭据和回调地址。',
  failed: '暂时无法验证 Discord 身份，请稍后重试。',
}

type Game = { Entry: typeof import('./Entry').default; account: string; admin: boolean }

export function DiscordLogin() {
  const transition = useInkTransition()
  const [game, setGame] = useState<Game>()
  const [checking, setChecking] = useState(true)
  const [error, setError] = useState(() => new URLSearchParams(location.search).get('login') ?? '')

  useEffect(() => {
    const controller = new AbortController()
    async function check() {
      try {
        const response = await fetch('/api/auth/session', { cache: 'no-store',
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(12000)]) })
        if (!response.ok) throw new Error()
        const { name, admin } = await response.json()
        if (typeof name === 'string' && name) {
          const { default: Entry } = await import('./Entry')
          if (!controller.signal.aborted) transition(() => setGame({ Entry, account: name, admin: admin === true }))
          return
        }
      } catch {
        if (!controller.signal.aborted) setError('failed')
      }
      if (!controller.signal.aborted) setChecking(false)
    }
    void check()
    // A restored page may belong to a session that has since logged out.
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) location.reload()
    }
    window.addEventListener('pageshow', onShow)
    return () => {
      controller.abort()
      window.removeEventListener('pageshow', onShow)
    }
  }, [transition])

  if (game) return <game.Entry account={game.account} admin={game.admin} />
  return <EntryFrame>
    <form className="entry-form discord-login" action="/api/auth/discord">
      <CloudThunderFrame />
      <h2>类脑通行令</h2>
      <p>加入任一类脑服务器，即可登录。</p>
      <button id="btn-discord-login" type="submit" disabled={checking} data-sound="open">
        <svg width="25" height="20" viewBox="0 0 30 24" fill="currentColor" aria-hidden="true">
          <path fillRule="evenodd" d="M6 3Q9 1 12 1L13 3Q15 2.7 17 3L18 1Q21 1 24 3Q29 10 29 19Q26 22 21 23L19 20L22 18Q15 21 8 18L11 20L9 23Q4 22 1 19Q1 10 6 3M12.5 13a2.5 3 0 1 0-5 0 2.5 3 0 1 0 5 0M22.5 13a2.5 3 0 1 0-5 0 2.5 3 0 1 0 5 0"/>
        </svg>
        {checking ? '正在核验身份…' : 'Discord 快捷登录'}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
      {Object.hasOwn(notices, error) && <p role="alert">{notices[error]}</p>}
      <small>授权仅用于核对账号和服务器成员资格</small>
    </form>
  </EntryFrame>
}
