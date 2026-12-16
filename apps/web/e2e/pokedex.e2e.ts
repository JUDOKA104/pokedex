import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoSideScroll, watchErrors } from './support.ts'

test('finds a Pokémon, opens its page, then the next one', async ({ page }) => {
  const errors = watchErrors(page)
  await page.goto('/fr')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    'Le Pokédex national, en mouvement',
  )
  await expectAccessible(page)
  await expectNoSideScroll(page)

  await page.getByRole('searchbox', { name: 'Rechercher un Pokémon' }).fill('pikachu')
  await page
    .getByRole('link', { name: /Pikachu/ })
    .first()
    .click()

  await expect(page).toHaveURL(/\/fr\/pokemon\/pikachu$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Pikachu')
  await expect(page).toHaveTitle('Pikachu · Pokédex')
  await expectAccessible(page)
  await expectNoSideScroll(page)
  expect(errors).toEqual([])
})

test('speaks the language of the address, and switches without leaving the page', async ({
  page,
}) => {
  await page.goto('/pokemon/charizard')
  await expect(page).toHaveURL(/\/fr\/pokemon\/charizard$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Dracaufeu')

  await page.getByRole('group', { name: 'Langue' }).getByRole('button', { name: 'EN' }).click()

  await expect(page).toHaveURL(/\/en\/pokemon\/charizard$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Charizard')
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
})

test('shows a page for an address that shows nothing', async ({ page }) => {
  await page.goto('/fr/nowhere')

  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable')
  await expectAccessible(page)
})

test('shows the legal notice and the privacy policy', async ({ page }) => {
  for (const [path, title] of [
    ['/fr/legal', 'Mentions légales'],
    ['/en/privacy', 'Privacy'],
  ]) {
    await page.goto(path)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title)
    await expectAccessible(page)
    await expectNoSideScroll(page)
  }
})
