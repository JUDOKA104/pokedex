import { useI18n } from '@/shared/i18n/i18n'
import './layout.css'

/** What shows while the index of the Pokédex arrives, before the first screen. */
export function BootScreen() {
  const { t } = useI18n()

  return (
    <div className="boot" role="status">
      <span className="spinner" aria-hidden />
      {t.boot}
    </div>
  )
}
