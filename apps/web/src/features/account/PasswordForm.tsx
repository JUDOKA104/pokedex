import { WarningIcon } from '@phosphor-icons/react'
import { useRef, useState, type FormEvent } from 'react'
import { errorMessage, fieldError } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { checkFilled, checkNewPassword } from './credentials'
import { endSessionOn401, focusFirstInvalid, isFormError, passwordFieldError } from './formError'
import { PasswordField } from './PasswordField'
import { changePassword } from './session'

/** The current password, then the new one: the API also checks its strength and known leaks. */
export function PasswordForm({ email }: { email: string }) {
  const { t } = useI18n()
  const form = useRef<HTMLFormElement>(null)
  const [current, setCurrent] = useState('')
  const [next, setNext] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const message = (code: string | null) => (code ? (t.errors.fields[code] ?? null) : null)
  const currentError =
    (submitted ? message(checkFilled(current)) : null) ??
    passwordFieldError(error, 'currentPassword', t)
  const nextError =
    (submitted ? message(checkNewPassword(next)) : null) ?? fieldError(error, 'newPassword', t)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (checkFilled(current) || checkNewPassword(next)) {
      focusFirstInvalid(form.current)
      return
    }
    setBusy(true)
    try {
      await changePassword(current, next)
      showToast({ message: t.account.passwordChanged })
      setCurrent('')
      setNext('')
      setSubmitted(false)
    } catch (failure) {
      endSessionOn401(failure)
      setError(failure)
      focusFirstInvalid(form.current)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form ref={form} className="panel account-form" onSubmit={submit} noValidate>
      <div className="panel-head">
        <h2>{t.account.passwordTitle}</h2>
        <p>{t.account.passwordText}</p>
      </div>
      {isFormError(error, ['currentPassword', 'newPassword']) && (
        <p className="alert" role="alert">
          <WarningIcon size={20} weight="duotone" aria-hidden />
          {errorMessage(error, t)}
        </p>
      )}
      {/* The address lets a password manager file the new password under the right account. */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <PasswordField
        id="account-current-password"
        label={t.account.currentPassword}
        value={current}
        onChange={(value) => {
          setCurrent(value)
          setError(null)
        }}
        autoComplete="current-password"
        error={currentError}
      />
      <PasswordField
        id="account-new-password"
        label={t.account.newPassword}
        value={next}
        onChange={(value) => {
          setNext(value)
          setError(null)
        }}
        autoComplete="new-password"
        error={nextError}
        hint={t.auth.passwordHint}
      />
      <div className="account-submit">
        <button type="submit" className="btn small solid" disabled={busy}>
          {busy && <span className="spinner" aria-hidden />}
          {t.account.savePassword}
        </button>
      </div>
    </form>
  )
}
