import { expect, test } from '@playwright/test'
import {
  expectAccessible,
  expectCleanLayout,
  expectNoSideScroll,
  totp,
  uniqueEmail,
} from './support.ts'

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
  // The signed-in pages, from a small phone to a wide screen.
  for (const address of ['/fr/account', '/fr/team']) {
    await page.goto(address)
    for (const width of [320, 390, 768, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 })
      await expectCleanLayout(page, `${address} signed in, at ${width}px`)
    }
  }
  await page.setViewportSize({ width: 1280, height: 800 })

  // The administration does not exist for an account without the role: the page of an unknown address,
  // and not one request to its API.
  const asked: string[] = []
  page.on('request', (request) => asked.push(new URL(request.url()).pathname))
  for (const address of ['/fr/admin', '/fr/nowhere']) {
    await page.goto(address)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Page introuvable')
    await expect(page).toHaveTitle('Page introuvable · Pokédex')
  }
  expect(asked.filter((path) => path.startsWith('/api/admin'))).toEqual([])
  await page.goto('/fr/account')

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
  const backupCode = (await codes.getByRole('listitem').first().innerText()).trim()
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

  // Turning it off takes the password and a code: a backup code does, the phone may be lost.
  await page.goto('/fr/account')
  await page.getByRole('button', { name: 'Désactiver', exact: true }).click()
  const off = page.getByRole('dialog', { name: 'Désactiver la double authentification ?' })
  await off.getByLabel('Mot de passe', { exact: true }).fill(password)
  await off.getByRole('button', { name: 'Désactiver', exact: true }).click()
  await expect(off.getByText('Ce champ est obligatoire.')).toBeVisible()
  await expectAccessible(page)
  await off.getByLabel('Code de l’appli').fill(backupCode)
  await off.getByRole('button', { name: 'Désactiver', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('Double authentification désactivée.')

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
