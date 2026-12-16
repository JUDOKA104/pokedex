/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/*
 * What the page may load: its own scripts, styles, fonts and API, and the images and cries of PokéAPI
 * that the media pipeline has not converted yet. No inline script, no eval, no plugin, no other site:
 * text that would slip into the page as HTML still could not run (XSS).
 */
const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: https://raw.githubusercontent.com",
  "media-src 'self' https://raw.githubusercontent.com",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
].join('; ')

// No other site frames the app (clickjacking), nor learns from where a visitor comes.
const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'same-origin',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
}

/**
 * The built page carries its policy, wherever it is served. Not in dev: the hot reload of Vite runs
 * inline scripts, which the policy forbids.
 */
function contentSecurityPolicy(): Plugin {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [
      {
        tag: 'meta',
        attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
        injectTo: 'head-prepend',
      },
    ],
  }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [react(), contentSecurityPolicy()],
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
      // Set in Docker (compose.dev.yaml): file changes from the host only reach the container by polling.
      watch: env.WATCH_POLLING === 'true' ? { usePolling: true, interval: 300 } : {},
      headers: SECURITY_HEADERS,
    },
    // The code is public: its maps let the errors of the browser point to the lines of src/.
    build: { sourcemap: true },
    // The built app, as production serves it: frame-ancestors only works as a header.
    preview: {
      headers: {
        ...SECURITY_HEADERS,
        'Content-Security-Policy': `${CONTENT_SECURITY_POLICY}; frame-ancestors 'none'`,
      },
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
