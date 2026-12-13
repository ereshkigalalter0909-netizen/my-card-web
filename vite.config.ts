import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { discordGate, loginAssets } from './server/discord.ts'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const config = loadEnv(mode, process.cwd(), 'DISCORD_')
  return {
    build: { manifest: true },
    server: {
      // Keep the SQLite database, journals and drafts outside Vite's file server.
      fs: { deny: ['.env', '.env.*', '*.{crt,pem,key,p12,pfx,cer,der}', '.npmrc', '.yarnrc.yml', '**/.git/**', '**/.world-data/**'] },
      watch: { ignored: ['**/.world-data/**'] },
    },
    plugins: [react(), {
      name: 'discord-login',
      configureServer(server) {
        server.middlewares.use(discordGate(config, 'dev'))
      },
      configurePreviewServer(server) {
        server.middlewares.use(discordGate(config, loginAssets()))
      },
    }],
  }
})
