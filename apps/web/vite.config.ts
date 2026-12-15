/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react()],
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
    },
    server: {
      host: true,
      port: 5173,
      // In dev, the browser only talks to Vite: /api and the media files are forwarded to Apache.
      proxy: {
        '/api': env.API_PROXY_TARGET ?? 'http://localhost:8080',
        '/media': env.API_PROXY_TARGET ?? 'http://localhost:8080',
      },
      // Set in Docker (compose.yaml): file changes from the host only reach the container by polling.
      watch: env.WATCH_POLLING === 'true' ? { usePolling: true, interval: 300 } : {},
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      // The JUnit report gives the test count to scripts/qa.ts. In GitHub Actions, failures become
      // annotations, and the CI job writes the quality report instead of Vitest.
      reporters:
        process.env.GITHUB_ACTIONS === 'true'
          ? ['default', 'junit', ['github-actions', { jobSummary: { enabled: false } }]]
          : ['default', 'junit'],
      outputFile: { junit: 'reports/vitest.junit.xml' },
    },
  }
})
