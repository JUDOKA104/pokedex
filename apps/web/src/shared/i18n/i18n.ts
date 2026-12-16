import type { Locale } from '@/shared/api/types'
import { createPersistedStore, useStore } from '@/shared/lib/store'
import { en } from './messages/en'
import { fr, type Messages } from './messages/fr'
import { isLocale, localize } from './paths'

const MESSAGES: Record<Locale, Messages> = { fr, en }

// One function per language, the same at every render: components can depend on it.
const PATHS: Record<Locale, (path: string) => string> = {
  fr: (path) => localize(path, 'fr'),
  en: (path) => localize(path, 'en'),
}

/**
 * The language of the interface and of the data. The address decides it (its route sets it here);
 * kept for the next visit, it picks the language of an address that has none.
 */
export const localeStore = createPersistedStore<Locale>(
  'pokedex.locale',
  () => (navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fr'),
  (saved) => (isLocale(saved) ? saved : null),
)

export function getLocale(): Locale {
  return localeStore.get()
}

export function useI18n(): { locale: Locale; t: Messages; path: (path: string) => string } {
  const locale = useStore(localeStore)

  return { locale, t: MESSAGES[locale], path: PATHS[locale] }
}

/** An address of the app in the current language, for code that runs outside of a component. */
export function localePath(path: string): string {
  return localize(path, localeStore.get())
}

export function formatNumber(value: number, locale: Locale, digits = 1): string {
  return value.toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    maximumFractionDigits: digits,
  })
}

export function formatDate(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleDateString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

export function formatDateTime(iso: string, locale: Locale): string {
  return new Date(iso).toLocaleString(locale === 'fr' ? 'fr-FR' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** The texts of the current language, for code that runs outside of a component. */
export function getMessages(): Messages {
  return MESSAGES[localeStore.get()]
}
