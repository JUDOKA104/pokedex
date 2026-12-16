import { CloudSlashIcon } from '@phosphor-icons/react'
import { useI18n } from '@/shared/i18n/i18n'
import { useOnline } from './online'
import './offline.css'

/** Offline, what was seen stays readable; signing in and saving wait for the network. */
export function OfflineBanner() {
  const { t } = useI18n()
  const online = useOnline()

  return (
    <div aria-live="polite" className="offline-slot">
      {!online && (
        <p className="offline-banner">
          <CloudSlashIcon size={18} weight="bold" aria-hidden />
          {t.offline.banner}
        </p>
      )}
    </div>
  )
}
