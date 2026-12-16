import { SignOutIcon, WarningIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { Dialog } from '@/shared/ui/Dialog'
import { endSessionOn401 } from './formError'
import { signOutEverywhere } from './session'

/** Ends every session of the account, this one included: then back to the sign-in page. */
export function SignOutEverywhere() {
  const { t, path } = useI18n()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const confirm = async () => {
    setBusy(true)
    setError(null)
    try {
      await signOutEverywhere()
      showToast({ message: t.security.signedOutEverywhere })
      navigate(path('/login'), { replace: true })
    } catch (failure) {
      endSessionOn401(failure)
      setError(failure)
      setBusy(false)
    }
  }

  return (
    <section className="panel account-security" aria-labelledby="sessions-title">
      <div className="panel-head">
        <h2 id="sessions-title">{t.security.sessionsTitle}</h2>
        <p>{t.security.sessionsText}</p>
      </div>
      <div className="account-submit">
        <button type="button" className="btn small" onClick={() => setOpen(true)}>
          <SignOutIcon size={18} weight="duotone" aria-hidden />
          {t.security.signOutEverywhere}
        </button>
      </div>
      <Dialog
        open={open}
        title={t.security.signOutEverywhereTitle}
        onClose={() => {
          setOpen(false)
          setError(null)
        }}
        busy={busy}
        actions={
          <button type="button" className="btn small destructive" onClick={confirm} disabled={busy}>
            {busy && <span className="spinner" aria-hidden />}
            {t.security.signOutEverywhere}
          </button>
        }
      >
        <p>{t.security.signOutEverywhereText}</p>
        {error !== null && (
          <p className="alert" role="alert">
            <WarningIcon size={20} weight="duotone" aria-hidden />
            {errorMessage(error, t)}
          </p>
        )}
      </Dialog>
    </section>
  )
}
