import { defineConfig, devices } from '@playwright/test'

/*
 * The journeys of a visitor, in a real browser, against a running stack: the dev stack by default
 * (http://localhost:5173), the production image with E2E_BASE_URL (docker/qa-production.mjs).
 * Each journey runs on a phone, a tablet, a laptop and an ultra-wide screen.
 */
export default defineConfig({
  testDir: 'e2e',
  testMatch: '**/*.e2e.ts',
  globalSetup: './e2e/warm-up.ts',
  fullyParallel: true,
  // The dev server of Vite serves each module apart: more browsers at once only make each one wait.
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  // The dev stack is slower than the image: no compiled cache, and every browser asks at once.
  timeout: 60_000,
  expect: { timeout: 15_000 },
  use: {
    baseURL: process.env.E2E_BASE_URL ?? 'http://localhost:5173',
    locale: 'fr-FR',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'phone', use: { ...devices['Pixel 7'] } },
    {
      name: 'tablet',
      use: { ...devices['Desktop Chrome'], viewport: { width: 768, height: 1024 } },
    },
    {
      name: 'laptop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1280, height: 800 } },
    },
    {
      name: 'ultra-wide',
      use: { ...devices['Desktop Chrome'], viewport: { width: 3440, height: 1440 } },
    },
  ],
})
