import { WarningIcon, XIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import { dismissToast, holdToast, useToast } from './toasts'
import './toaster.css'

export function Toaster() {
  const toast = useToast()
  const { t } = useI18n()

  return (
    <div className="toaster" role="status" aria-live="polite">
      {toast && (
        <div
          key={toast.id}
          className="toast"
          onPointerEnter={() => holdToast(true)}
          onPointerLeave={() => holdToast(false)}
          onFocus={() => holdToast(true)}
          onBlur={() => holdToast(false)}
        >
          {toast.image ? (
            <img src={toast.image} alt="" width={40} height={40} />
          ) : (
            toast.tone === 'warning' && <WarningIcon size={22} weight="duotone" aria-hidden />
          )}
          <span>{toast.message}</span>
          {toast.action && (
            <Link to={toast.action.to} onClick={dismissToast}>
              {toast.action.label}
            </Link>
          )}
          <button
            type="button"
            className="toast-close"
            onClick={dismissToast}
            aria-label={t.common.close}
          >
            <XIcon size={16} weight="bold" aria-hidden />
          </button>
        </div>
      )}
    </div>
  )
}
