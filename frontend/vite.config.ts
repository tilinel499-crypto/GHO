import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const devCertificateDirectory = join(
  dirname(fileURLToPath(import.meta.url)),
  process.env.GHO_DEV_CERT_DIR ?? '.devcerts.local',
)
const devCertificatePath = join(devCertificateDirectory, 'server.pfx')
const devPassphrasePath = join(devCertificateDirectory, 'passphrase.txt')
const hasDevCertificate = existsSync(devCertificatePath)
const hasDevPassphrase = existsSync(devPassphrasePath)

if (hasDevCertificate !== hasDevPassphrase) {
  throw new Error('Local HTTPS requires both server.pfx and passphrase.txt in frontend/.devcerts.local.')
}

const localHttps = hasDevCertificate
  ? {
      pfx: readFileSync(devCertificatePath),
      passphrase: readFileSync(devPassphrasePath, 'utf8').trim(),
    }
  : undefined

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
  ],
  test: {
    exclude: ['.tsupgrader/**', 'node_modules/**', 'dist/**'],
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    https: localHttps,
    proxy: {
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true,
        configure: (proxy) => {
          proxy.on('proxyReq', (proxyRequest) => {
            proxyRequest.removeHeader('origin')
          })
        },
      },
    },
  },
})