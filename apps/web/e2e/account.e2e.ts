import { expect, test } from '@playwright/test'
import { expectAccessible, expectNoSideScroll, totp, uniqueEmail } from './support.ts'

// The API lets an address create five accounts an hour: one journey per run, on the laptop.
test('creates an account, turns two-factor sign-in on, signs in with a code, then deletes it', async ({
  page,
}, testInfo) => {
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

  // Two-factor sign-in: the password, then the key read by the app and its first code.
  await page.getByRole('button', { name: 'Activer', exact: true }).click()
  const setUp = page.getByRole('dialog', { name: 'Activer la double authentification' })
  await setUp.getByLabel('Mot de passe', { exact: true }).fill(password)
  await setUp.getByRole('button', { name: 'Continuer' }).click()
  await expect(setUp.getByRole('img', { name: /QR code/ })).toBeVisible()
  await expectAccessible(page)
  const key = await setUp.locator('.two-factor-key code').innerText()
  await setUp.getByLabel('Code affiché par l’appli').fill(totp(key))
  await setUp.getByRole('button', { name: 'Activer', exact: true }).click()
  const codes = page.getByRole('dialog', { name: 'Vos codes de secours' })
  await expect(codes.getByRole('listitem')).toHaveCount(10)
  await expectAccessible(page)
  await codes.getByRole('button', { name: 'J’ai gardé mes codes' }).click()
  await expect(page.getByText('10 codes de secours restants')).toBeVisible()

  // Signing in again asks for the code, after the password.
  await page.getByRole('button', { name: 'Mon compte', exact: true }).click()
  await page.getByRole('button', { name: 'Se déconnecter', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Vous êtes déconnecté.')
  await page.goto('/fr/login')
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Mot de passe', { exact: true }).fill(password)
  await page.getByRole('button', { name: 'Se connecter' }).click()
  await expect(page.getByRole('heading', { name: 'Double authentification' })).toBeVisible()
  await expectAccessible(page)
  await page.getByLabel('Code de l’appli').fill(totp(key, 1))
  await page.getByRole('button', { name: 'Vérifier' }).click()
  await expect(page.getByRole('status')).toContainText('Vous êtes connecté.')

  await page.goto('/fr/account')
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
