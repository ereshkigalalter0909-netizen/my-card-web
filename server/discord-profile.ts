const guildIds = new Set(['1380075940285124724', '1134557553011998840'])
const api = 'https://discord.com/api/v10'

export async function discordProfile(request: typeof fetch, clientId: string, secret: string, uri: string, code: string) {
  const signal = AbortSignal.timeout(20000)
  const token = await request(api + '/oauth2/token', {
    method: 'POST', signal, redirect: 'error',
    body: new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: uri,
      client_id: clientId, client_secret: secret }),
  })
  if (!token.ok) throw new Error('Discord verification failed')
  const { access_token } = await token.json() as { access_token?: string }
  if (!access_token || typeof access_token !== 'string') throw new Error('Discord verification failed')
  const get = async (route: string) => {
    const response = await request(api + route, {
      headers: { Authorization: 'Bearer ' + access_token }, signal, redirect: 'error',
    })
    if (!response.ok) throw new Error('Discord unavailable')
    return response.json()
  }
  const guilds = await get('/users/@me/guilds?limit=200')
  if (!Array.isArray(guilds)) throw new Error('Discord verification failed')
  if (!guilds.some(guild => guildIds.has(guild.id))) return null
  const profile = await get('/users/@me') as { username: string; id?: string }
  if (typeof profile.username !== 'string' || !profile.username) throw new Error('Discord verification failed')
  return profile
}
