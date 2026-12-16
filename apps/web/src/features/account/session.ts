import { useSyncExternalStore } from 'react'
import { request } from '@/shared/api/client'
import type { Account, Locale, TwoFactorSetUp } from '@/shared/api/types'

/*
 * Who is signed in. The session lives in an HttpOnly cookie, out of reach of this code:
 * the app only asks the API, and keeps the answer here.
 */

let account: Account | null = null
let checked: Promise<Account | null> | null = null
/** False while the session could not be checked for want of network: who is signed in is not known. */
let known = true
const listeners = new Set<() => void>()

function setAccount(next: Account | null): void {
  account = next
  listeners.forEach((listener) => listener())
}

/**
 * Asks once per visit; a failure counts as signed out, the Pokédex works without an account. Without
 * network the question is asked again when it comes back: a visit begun offline finds its account.
 */
export function loadSession(): Promise<Account | null> {
  checked ??= request<{ account: Account | null }>('/api/auth/session').then(
    (session) => {
      known = true
      setAccount(session.account)
      return session.account
    },
    () => {
      checked = null
      known = false
      window.addEventListener('online', () => void loadSession(), { once: true })
      return null
    },
  )

  return checked
}

/**
 * With two-factor sign-in on, the API first answers "two_factor_required": the page asks for the code,
 * then sends the three again.
 */
export async function signIn(
  email: string,
  password: string,
  remember: boolean,
  code?: string,
): Promise<Account> {
  const signedIn = await request<Account>('/api/auth/login', {
    method: 'POST',
    body: { email, password, remember, ...(code === undefined ? {} : { code }) },
  })
  setAccount(signedIn)

  return signedIn
}

export async function signUp(email: string, password: string, locale: Locale): Promise<Account> {
  const created = await request<Account>('/api/auth/register', {
    method: 'POST',
    body: { email, password, locale },
  })
  setAccount(created)

  return created
}

export async function signOut(): Promise<void> {
  await request<void>('/api/auth/logout', { method: 'POST' })
  setAccount(null)
}

/** Keeps the language of the account in step with the interface, for the next visit on another device. */
export function saveLocale(locale: Locale): void {
  if (account === null || account.locale === locale) {
    return
  }
  setAccount({ ...account, locale })
  request<Account>('/api/account', { method: 'PATCH', body: { locale } }).catch(() => {
    // Not worth an error message: the interface already speaks the new language.
  })
}

/** The API signs the account in again after this change: the session keeps going. */
export async function changeEmail(email: string, password: string): Promise<Account> {
  const changed = await request<Account>('/api/account/email', {
    method: 'PUT',
    body: { email, password },
  })
  setAccount(changed)

  return changed
}

/** Signs out the other browsers of the account; this one stays signed in. */
export function changePassword(currentPassword: string, newPassword: string): Promise<void> {
  return request<void>('/api/account/password', {
    method: 'PUT',
    body: { currentPassword, newPassword },
  })
}

/** Deletes the account and its teams, then ends the session. */
export async function deleteAccount(password: string): Promise<void> {
  await request<void>('/api/account', { method: 'DELETE', body: { password } })
  setAccount(null)
}

/** A new secret for the app: two-factor sign-in turns on once a first code confirms it. */
export function setUpTwoFactor(password: string): Promise<TwoFactorSetUp> {
  return request<TwoFactorSetUp>('/api/account/two-factor', { method: 'POST', body: { password } })
}

/** Signs out the other browsers of the account; this one stays signed in. */
export async function enableTwoFactor(code: string): Promise<string[]> {
  const enabled = await request<{ account: Account; backupCodes: string[] }>(
    '/api/account/two-factor',
    { method: 'PUT', body: { code } },
  )
  setAccount(enabled.account)

  return enabled.backupCodes
}

/** The former backup codes stop working. Takes the password and a code. */
export async function replaceBackupCodes(password: string, code: string): Promise<string[]> {
  const replaced = await request<{ account: Account; backupCodes: string[] }>(
    '/api/account/two-factor/backup-codes',
    { method: 'POST', body: { password, code } },
  )
  setAccount(replaced.account)

  return replaced.backupCodes
}

/** Takes the password and a code; signs out the other browsers of the account. */
export async function disableTwoFactor(password: string, code: string): Promise<void> {
  setAccount(
    await request<Account>('/api/account/two-factor', {
      method: 'DELETE',
      body: { password, code },
    }),
  )
}

/** Ends every session and remembered browser of the account, this one included. */
export async function signOutEverywhere(): Promise<void> {
  await request<void>('/api/account/sign-out-everywhere', { method: 'POST' })
  setAccount(null)
}

/** The API answered 401: the session ended (signed out elsewhere, password changed). */
export function sessionExpired(): void {
  setAccount(null)
}

/** Whether the API said who is signed in: false offline, until the network comes back. */
export function isSessionKnown(): boolean {
  return known
}

export function getAccount(): Account | null {
  return account
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useAccount(): Account | null {
  return useSyncExternalStore(subscribeSession, getAccount, getAccount)
}
