import type { Locale } from '@/shared/api/types'

/*
 * The language is the first segment of every address ("/fr/pokemon/charizard"): a link opens the page
 * in the language it was shared in, and each language has its own addresses for search engines.
 */

export const LOCALES: readonly Locale[] = ['fr', 'en']

export const isLocale = (value: unknown): value is Locale => value === 'fr' || value === 'en'

/** The language an address starts with, or null. */
export function localeOfPath(pathname: string): Locale | null {
  const first = pathname.split('/')[1]
  return isLocale(first) ? first : null
}

/** An address of the app ("/team", "/pokemon/pikachu?x=1") in a language. */
export function localize(path: string, locale: Locale): string {
  return path === '/' ? `/${locale}` : `/${locale}${path}`
}

/** The same address in another language: what the language switch opens. */
export function switchLocale(pathname: string, locale: Locale): string {
  const current = localeOfPath(pathname)
  const rest = current === null ? pathname : pathname.slice(current.length + 1)
  return localize(rest === '' ? '/' : rest, locale)
}
