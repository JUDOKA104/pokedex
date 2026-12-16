import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoSideScroll, uniqueEmail } from './support.ts'

// The API lets an address create five accounts an hour: one journey per run, on the laptop.
test('creates an account, manages it, then deletes it', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'laptop', 'One account per run (rate limit of the API).')
  const email = uniqueEmail()
  const password = `Lantern ${Date.now()} harbour quietly`

  await page.goto('/fr/register')
  await expectAccessible(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Créer mon compte' }).click()
  await expect(page.getByRole('status')).toContainText('Compte créé')

  await page.goto('/fr/account')
  await expect(page.getByText(email).first()).toBeVisible()
  await expectAccessible(page)
  await expectNoSideScroll(page)

  await page.getByRole('button', { name: 'Supprimer mon compte' }).click()
  const dialog = page.getByRole('dialog', { name: 'Supprimer votre compte ?' })
  await expect(dialog).toBeVisible()
  await expectAccessible(page)
  await dialog.getByLabel('Saisissez votre mot de passe pour confirmer.').fill(password)
  await dialog.getByRole('button', { name: 'Supprimer définitivement' }).click()

  await expect(page).toHaveURL(/\/fr$/)
  await expect(page.getByRole('status')).toContainText('Votre compte a été supprimé.')
  await expect(page.getByRole('link', { name: 'Se connecter' })).toBeVisible()
})
