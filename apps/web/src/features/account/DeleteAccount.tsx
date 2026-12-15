import { TrashIcon, WarningIcon } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { Dialog } from '@/shared/ui/Dialog'
import { checkFilled } from './credentials'
import { endSessionOn401, isFormError, passwordFieldError } from './formError'
import { PasswordField } from './PasswordField'
import { deleteAccount } from './session'

/** Deleting asks twice: a dialog that says what is lost, then the password. */
export function DeleteAccount({ email }: { email: string }) {
  const { t, path } = useI18n()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const blank = submitted && checkFilled(password) !== null
  const passwordError = blank
    ? (t.errors.fields.is_blank ?? null)
    : passwordFieldError(error, 'password', t)

  const close = () => {
    setOpen(false)
    setPassword('')
    setSubmitted(false)
    setError(null)
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (checkFilled(password)) return
    setBusy(true)
    try {
      await deleteAccount(password)
      showToast({ message: t.account.deleted })
      navigate(path('/'), { replace: true })
    } catch (failure) {
      endSessionOn401(failure)
      setError(failure)
      setBusy(false)
    }
  }

  return (
    <section className="panel account-danger" aria-labelledby="account-danger-title">
      <div className="panel-head">
        <h2 id="account-danger-title">{t.account.dangerTitle}</h2>
      </div>
      <p>{t.account.dangerText}</p>
      <div className="account-submit">
        <button type="button" className="btn small danger" onClick={() => setOpen(true)}>
          <TrashIcon size={18} weight="duotone" aria-hidden />
          {t.account.delete}
        </button>
      </div>
      <Dialog
        open={open}
        title={t.account.deleteTitle}
        onClose={close}
        busy={busy}
        actions={
          <button
            type="submit"
            form="delete-account"
            className="btn small destructive"
            disabled={busy}
          >
            {busy && <span className="spinner" aria-hidden />}
            {t.account.deleteConfirm}
          </button>
        }
      >
        <p>{t.account.deleteText}</p>
        <form id="delete-account" className="dialog-form" onSubmit={submit} noValidate>
          {isFormError(error, ['password']) && (
            <p className="alert" role="alert">
              <WarningIcon size={20} weight="duotone" aria-hidden />
              {errorMessage(error, t)}
            </p>
          )}
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <PasswordField
            id="delete-password"
            label={t.account.deletePassword}
            value={password}
            onChange={(value) => {
              setPassword(value)
              setError(null)
            }}
            autoComplete="current-password"
            error={passwordError}
          />
        </form>
      </Dialog>
    </section>
  )
}
