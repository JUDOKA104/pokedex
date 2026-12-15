import { useSyncExternalStore } from 'react'
import { request } from '@/shared/api/client'
import type { Account, Locale } from '@/shared/api/types'

/*
 * Who is signed in. The session lives in an HttpOnly cookie, out of reach of this code:
 * the app only asks the API, and keeps the answer here.
 */

let account: Account | null = null
let checked: Promise<Account | null> | null = null
const listeners = new Set<() => void>()

function setAccount(next: Account | null): void {
  account = next
  listeners.forEach((listener) => listener())
}

/** Asks once per visit; a failure counts as signed out, the Pokédex works without an account. */
export function loadSession(): Promise<Account | null> {
  checked ??= request<{ account: Account | null }>('/api/auth/session').then(
    (session) => {
      setAccount(session.account)
      return session.account
    },
    () => null,
  )

  return checked
}

export async function signIn(email: string, password: string, remember: boolean): Promise<Account> {
  const signedIn = await request<Account>('/api/auth/login', {
    method: 'POST',
    body: { email, password, remember },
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

/** The API answered 401: the session ended (signed out elsewhere, password changed). */
export function sessionExpired(): void {
  setAccount(null)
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
