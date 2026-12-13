import { createHmac, timingSafeEqual } from 'node:crypto'

type Identity = { name: string; id?: string; expires: number }

function signature(payload: string, secret: string) {
  return createHmac('sha256', secret).update('zhutian.session.v1.' + payload).digest('base64url')
}

export function signSession(identity: Identity, secret: string) {
  const payload = Buffer.from(JSON.stringify(identity)).toString('base64url')
  return payload + '.' + signature(payload, secret)
}

export function readSession(value: string, secret?: string): Identity | undefined {
  if (!secret || !value || value.length > 4096) return
  const [payload, mac, extra] = value.split('.')
  if (!payload || !mac || extra !== undefined) return
  const expected = Buffer.from(signature(payload, secret))
  const actual = Buffer.from(mac)
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Identity
    if (typeof data.name === 'string' && data.expires > Date.now()) return data
  } catch { return }
}
