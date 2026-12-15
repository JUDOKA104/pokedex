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
      // In dev, the browser only talks to Vite: /api is forwarded to the Symfony API.
      proxy: {
        '/api': env.API_PROXY_TARGET ?? 'http://localhost:8080',
      },
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./src/test/setup.ts'],
      css: false,
      // The JUnit report feeds the summary of scripts/qa.ts. In GitHub Actions, failures become
      // annotations, and scripts/qa.ts writes the job summary instead of Vitest.
      reporters:
        process.env.GITHUB_ACTIONS === 'true'
          ? ['default', 'junit', ['github-actions', { jobSummary: { enabled: false } }]]
          : ['default', 'junit'],
      outputFile: { junit: 'reports/vitest.junit.xml' },
    },
  }
})
