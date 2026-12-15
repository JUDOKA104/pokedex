import { useLocation, useNavigate } from 'react-router'
import { saveLocale } from '@/features/account/session'
import type { Locale } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { LOCALES, switchLocale } from '@/shared/i18n/paths'

/** The language of the interface and of the data: the same page opens at its address in the other one. */
export function LanguageSwitch() {
  const { t, locale } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()

  const choose = (next: Locale) => {
    if (next === locale) return
    saveLocale(next)
    navigate(switchLocale(location.pathname, next) + location.search + location.hash, {
      preventScrollReset: true,
    })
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
