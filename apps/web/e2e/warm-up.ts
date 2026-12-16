import { chromium, type FullConfig } from '@playwright/test'

/**
 * Opens the app once before the journeys. On a stack that just started, Vite bundles the dependencies at the
 * first visit, then reloads the page, and Symfony compiles its cache: the journeys must not race with that.
 */
export default async function warmUp(config: FullConfig): Promise<void> {
  const { baseURL } = config.projects[0].use
  const browser = await chromium.launch()
  const page = await browser.newPage({ baseURL })
  try {
    for (const path of ['/fr', '/fr/pokemon/pikachu', '/en/team']) {
      await page.goto(path)
      await page.getByRole('heading', { level: 1 }).waitFor({ timeout: 120_000 })
    }
  } finally {
    await browser.close()
  }
}
