import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoSideScroll, watchErrors } from './support.ts'

test('compares Pokémon side by side, from a link that can be shared', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/fr/compare?ids=6,9,999999')

  await expect(page).toHaveURL(/\/fr\/compare\?ids=6,9$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Comparer des Pokémon')
  await expect(page.getByRole('link', { name: 'Dracaufeu' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tortank' })).toBeVisible()

  await page
    .getByRole('searchbox', { name: 'Ajouter un Pokémon à la comparaison' })
    .fill('florizarre')
  await page.getByRole('searchbox', { name: 'Ajouter un Pokémon à la comparaison' }).press('Enter')

  await expect(page).toHaveURL(/\?ids=6,9,3$/)
  await expect(page.getByRole('table').first()).toContainText('Florizarre')

  // The web of the stats: a row of the totals hides its Pokémon, and shows it again.
  const web = page.getByRole('img', { name: /^Toile des statistiques de base/ })
  await expect(web).toContainText('Vitesse')
  await expect(web).toHaveAttribute('aria-label', /Florizarre/)
  const row = page
    .getByRole('group', { name: /Montrer ou cacher/ })
    .getByRole('button', { name: /Florizarre/ })
  await row.click()
  await expect(row).toHaveAttribute('aria-pressed', 'false')
  await expect(web).not.toHaveAttribute('aria-label', /Florizarre/)
  await row.click()
  await expect(row).toHaveAttribute('aria-pressed', 'true')
  await expectAccessible(page)
  await expectNoSideScroll(page)
  expect(errors).toEqual([])
})

test('names a wild Pokémon from its silhouette', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/fr/encounter/wild')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Un Pokémon sauvage apparaît !')
  await expect(page.getByRole('img', { name: 'Silhouette du Pokémon sauvage' })).toBeVisible()
  await expectAccessible(page)

  const field = page.getByRole('textbox', { name: 'Nom du Pokémon' })
  await field.fill('Pas un Pokémon')
  await field.press('Enter')
  await expect(page.getByRole('status').filter({ hasText: 'Ce n’est pas lui' })).toBeVisible()
  await expect(page.getByText('2 essais', { exact: true })).toBeVisible()
  await expect(field).toHaveValue('')

  await page.getByRole('button', { name: 'Je donne ma langue au chat' }).click()
  await expect(page.getByRole('status').filter({ hasText: /^C’était / })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pokémon suivant' })).toBeFocused()
  await page.getByRole('button', { name: 'Pokémon suivant' }).click()
  await expect(field).toBeVisible()
  await expectNoSideScroll(page)
  expect(errors).toEqual([])
})

test('forecasts a duel against the team of another trainer, and shows its own as a QR code', async ({
  page,
}) => {
  const errors = watchErrors(page)
  await page.goto('/fr/encounter/duel?team=6,9,3&name=Ondine')
  await expect(page.getByText('Votre équipe est vide')).toBeVisible()

  await page.goto('/fr/team')
  await page.evaluate(() => localStorage.setItem('pokedex.team', JSON.stringify([25, 94])))
  await page.goto('/fr/encounter/duel?team=6,9,3&name=Ondine')

  await expect(page.getByRole('heading', { name: 'Équipe d’Ondine' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Chances' })).toBeVisible()
  await expect(page.getByRole('table')).toContainText('Ectoplasma')
  await expectAccessible(page)
  await expectNoSideScroll(page)

  await page.goto('/fr/encounter/meet')
  await page.getByRole('textbox', { name: 'Votre nom de dresseur' }).fill('Sacha')
  await expect(page.getByRole('img', { name: 'QR code de votre équipe' })).toBeVisible()
  await expectAccessible(page)
  expect(errors).toEqual([])
})

test('keeps the pages already seen readable offline', async ({ page, context }) => {
  await page.goto('/fr/pokemon/pikachu')
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pikachu')
  // The dev server of Vite loads its own client: the worker is only put in place in the built app.
  const registered = (await page.locator('script[src*="/@vite/client"]').count()) === 0
  test.skip(!registered, 'The service worker only runs in the built app.')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  // The worker sorts what the first visit loaded before it was there.
  await expect
    .poll(() => page.evaluate(async () => (await caches.keys()).length), { timeout: 15_000 })
    .toBeGreaterThanOrEqual(3)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pikachu')

  await context.setOffline(true)
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pikachu')
  await expect(page.getByText(/^Hors ligne/)).toBeVisible()

  if (await page.getByRole('button', { name: 'Menu' }).isVisible()) {
    await page.getByRole('button', { name: 'Menu' }).click()
  }
  await page.getByRole('link', { name: 'Pokédex' }).first().click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Le Pokédex national, en mouvement',
  )
  await context.setOffline(false)
  await expect(page.getByText(/^Hors ligne/)).toBeHidden()
})
