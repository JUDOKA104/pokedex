import { useRevalidator } from 'react-router'
import { saveLocale } from '@/features/account/session'
import type { Locale } from '@/shared/api/types'
import { localeStore, useI18n } from '@/shared/i18n/i18n'

const LOCALES: Locale[] = ['fr', 'en']

/** The language of the interface and of the data: the open page loads again in the other one. */
export function LanguageSwitch() {
  const { t, locale } = useI18n()
  const revalidator = useRevalidator()

  const choose = (next: Locale) => {
    if (next === locale) return
    localeStore.set(next)
    saveLocale(next)
    void revalidator.revalidate()
  }

  return (
    <div className="seg" role="group" aria-label={t.nav.language}>
      {LOCALES.map((candidate) => (
        <button
          key={candidate}
          type="button"
          lang={candidate}
          aria-pressed={candidate === locale}
          onClick={() => choose(candidate)}
        >
          {candidate.toUpperCase()}
        </button>
      ))}
    </div>
  )
}
