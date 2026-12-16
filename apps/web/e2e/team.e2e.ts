import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoSideScroll } from './support.ts'

test('builds a team without an account, and exports it for Showdown', async ({ page }) => {
  await page.goto('/fr/pokemon/charizard')
  await page.getByRole('button', { name: 'Ajouter à l’équipe' }).click()
  await page.goto('/fr/pokemon/pikachu')
  await page.getByRole('button', { name: 'Ajouter à l’équipe' }).click()

  await page.goto('/fr/team')

  await expect(page.getByRole('link', { name: /Dracaufeu/ }).first()).toBeVisible()
  await expect(page.getByRole('textbox', { name: /Showdown/ })).toHaveValue(
    /Charizard[\s\S]*Pikachu/,
  )
  await expectAccessible(page)
  await expectNoSideScroll(page)
})
