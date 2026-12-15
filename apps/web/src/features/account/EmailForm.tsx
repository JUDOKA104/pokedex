import { WarningIcon } from '@phosphor-icons/react'
import { useRef, useState, type FormEvent } from 'react'
import { errorMessage, fieldError } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { FieldError } from '@/shared/ui/FieldError'
import { checkEmail, checkFilled } from './credentials'
import { endSessionOn401, focusFirstInvalid, isFormError, passwordFieldError } from './formError'
import { PasswordField } from './PasswordField'
import { changeEmail } from './session'

/** A new address, confirmed by the password: whoever finds the browser open cannot take the account. */
export function EmailForm({ current }: { current: string }) {
  const { t } = useI18n()
  const form = useRef<HTMLFormElement>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const message = (code: string | null) => (code ? (t.errors.fields[code] ?? null) : null)
  const emailError =
    (submitted ? message(checkEmail(email)) : null) ?? fieldError(error, 'email', t)
  const passwordError =
    (submitted ? message(checkFilled(password)) : null) ?? passwordFieldError(error, 'password', t)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (checkEmail(email) || checkFilled(password)) {
      focusFirstInvalid(form.current)
      return
    }
    setBusy(true)
    try {
      await changeEmail(email.trim(), password)
      showToast({ message: t.account.emailChanged })
      setEmail('')
      setPassword('')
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
        <h2>{t.account.emailTitle}</h2>
        <p>{t.account.emailText}</p>
      </div>
      <p className="account-current">
        <span>{t.auth.email}</span>
        <strong>{current}</strong>
      </p>
      {isFormError(error, ['email', 'password']) && (
        <p className="alert" role="alert">
          <WarningIcon size={20} weight="duotone" aria-hidden />
          {errorMessage(error, t)}
        </p>
      )}
      <div className="field">
        <label htmlFor="account-email">{t.account.newEmail}</label>
        <input
          id="account-email"
          type="email"
          aria-required
          maxLength={180}
          autoComplete="email"
          inputMode="email"
          spellCheck={false}
          value={email}
          aria-invalid={emailError !== null}
          aria-describedby={emailError ? 'account-email-error' : undefined}
          onChange={(event) => {
            setEmail(event.target.value)
            setError(null)
          }}
        />
        <FieldError id="account-email-error" message={emailError} />
      </div>
      <PasswordField
        id="account-email-password"
        label={t.account.currentPassword}
        value={password}
        onChange={(value) => {
          setPassword(value)
          setError(null)
        }}
        autoComplete="current-password"
        error={passwordError}
      />
      <div className="account-submit">
        <button type="submit" className="btn small solid" disabled={busy}>
          {busy && <span className="spinner" aria-hidden />}
          {t.account.saveEmail}
        </button>
      </div>
    </form>
  )
}
