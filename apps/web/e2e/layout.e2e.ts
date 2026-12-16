import { expect, test } from '@playwright/test'
import { expectCleanLayout } from './support.ts'

/*
 * Every screen, at the widths people use: from the smallest phones to ultra-wide screens. The phone
 * project takes the narrow widths (touch, phone browser), the laptop project the wide ones.
 */
const PHONE_WIDTHS = [320, 360, 375, 390, 414, 480, 520, 600]
const SCREEN_WIDTHS = [640, 744, 768, 820, 900, 1024, 1180, 1280, 1440, 1920, 2560, 3440]

const PAGES = [
  '/fr',
  '/fr?page=3',
  '/en?types=dragon',
  '/fr/pokemon/pikachu',
  '/fr/pokemon/charizard',
  '/en/pokemon/charizard-gmax',
  '/fr/pokemon/mr-mime',
  '/fr/team',
  '/fr/compare',
  '/fr/compare?ids=6,9,3,150',
  '/fr/encounter',
  '/fr/encounter/wild',
  '/fr/encounter/duel?team=130,59,445,248,373,376&name=Ondine',
  '/fr/encounter/meet',
  '/fr/login',
  '/fr/register',
  '/fr/legal',
  '/fr/privacy',
  '/fr/admin',
  '/fr/nowhere',
]

for (const address of PAGES) {
  test(`lays out ${address} at every width`, async ({ page }, testInfo) => {
    const widths =
      testInfo.project.name === 'phone'
        ? PHONE_WIDTHS
        : testInfo.project.name === 'laptop'
          ? SCREEN_WIDTHS
          : []
    test.skip(widths.length === 0, 'The phone and laptop projects cover every width.')

    // A team of six and four Pokémon to compare, so that the counters and the team show.
    await page.goto('/fr/legal')
    await page.evaluate(() => {
      localStorage.setItem('pokedex.team', JSON.stringify([6, 9, 3, 25, 94, 149]))
      localStorage.setItem('pokedex.compare', JSON.stringify([6, 9, 3, 150]))
    })
    await page.goto(address)
    await expect(page.locator('main')).toBeVisible()

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      await expectCleanLayout(page, `${address} at ${width}px`)
    }
  })
}

test('lines up the compared Pokémon in even rows, never one alone under the others', async ({
  page,
}, testInfo) => {
  const widths =
    testInfo.project.name === 'phone'
      ? PHONE_WIDTHS
      : testInfo.project.name === 'laptop'
        ? SCREEN_WIDTHS
        : []
  test.skip(widths.length === 0, 'The phone and laptop projects cover every width.')

  for (const ids of ['6,25', '6,25,9', '6,25,10036,150']) {
    await page.goto(`/fr/compare?ids=${ids}`)
    const cards = page.locator('.compared-card')
    await expect(cards).toHaveCount(ids.split(',').length)

    for (const width of widths) {
      await page.setViewportSize({ width, height: 900 })
      const rows = await cards.evaluateAll((all) => {
        const count = new Map<number, number>()
        for (const card of all) {
          const top = Math.round(card.getBoundingClientRect().top)
          count.set(top, (count.get(top) ?? 0) + 1)
        }
        return [...count.values()]
      })
      expect(new Set(rows).size, `${ids} at ${width}px: rows of ${rows.join(', ')}`).toBe(1)
      await expectCleanLayout(page, `the ${rows.length} rows of ${ids} at ${width}px`)
    }
  }
})

test('opens the phone menu without breaking the header', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'phone', 'The menu is for phones.')
  await page.goto('/fr/pokemon/pikachu')

  const menu = page.getByRole('button', { name: 'Menu' })
  await expect(menu).toBeVisible()
  await expect(page.getByRole('navigation', { name: 'Navigation principale' })).toBeHidden()
  await menu.click()
  const nav = page.getByRole('navigation', { name: 'Navigation principale' })
  await expect(nav).toBeVisible()
  await expectCleanLayout(page, 'the phone menu, open')

  await page.keyboard.press('Escape')
  await expect(nav).toBeHidden()
  await expect(menu).toBeFocused()

  await menu.click()
  await nav.getByRole('link', { name: 'Rencontre' }).click()
  await expect(page).toHaveURL(/\/fr\/encounter$/)
  await expect(nav).toBeHidden()
})
