import type { Locale } from '@/shared/api/types'
import { createPersistedStore, useStore } from '@/shared/lib/store'
import { en } from './messages/en'
import { fr, type Messages } from './messages/fr'

const MESSAGES: Record<Locale, Messages> = { fr, en }

const isLocale = (value: unknown): value is Locale => value === 'fr' || value === 'en'

/** The language of the interface and of the data: saved, else the browser's, else French. */
export const localeStore = createPersistedStore<Locale>(
  'pokedex.locale',
  () => (navigator.language.toLowerCase().startsWith('en') ? 'en' : 'fr'),
  (saved) => (isLocale(saved) ? saved : null),
)

export function getLocale(): Locale {
  return localeStore.get()
}

export function useI18n(): { locale: Locale; t: Messages } {
  const locale = useStore(localeStore)

  return { locale, t: MESSAGES[locale] }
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

/** The texts of the current language, for code that runs outside of a component. */
export function getMessages(): Messages {
  return MESSAGES[localeStore.get()]
}
