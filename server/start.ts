import { createServer } from 'node:http'
import sirv from 'sirv'
import { discordGate, loginAssets } from './discord.ts'

const serve = sirv('dist', { etag: true })
const gate = discordGate(process.env, loginAssets())
const port = Number(process.env.PORT || 3000)
createServer((req, res) => {
  gate(req, res, () => serve(req, res)).catch(() => {
    if (!res.headersSent) res.writeHead(500)
    res.end()
  })
}).listen(port, process.env.HOST || '127.0.0.1', () => console.log('苍玄界 · ' + port))
