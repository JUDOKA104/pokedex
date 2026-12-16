import { WarningIcon } from '@phosphor-icons/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { ApiError } from '@/shared/api/client'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { Dialog } from '@/shared/ui/Dialog'
import { FieldError } from '@/shared/ui/FieldError'
import { checkFilled } from './credentials'
import { endSessionOn401, isFormError, passwordFieldError } from './formError'
import { PasswordField } from './PasswordField'

interface Props {
  open: boolean
  id: string
  title: string
  text: string
  email: string
  /** The button that sends the password. */
  confirm: ReactNode
  destructive?: boolean
  /** Asks a code of the app (or a backup code) as well: what touches the second factor takes both. */
  withCode?: boolean
  onConfirm: (password: string, code: string) => Promise<void>
  onClose: () => void
}

/** A change the API makes only with the password: a dialog that asks for it, and shows a wrong one. */
export function PasswordPrompt({
  open,
  id,
  title,
  text,
  email,
  confirm,
  destructive = false,
  withCode = false,
  onConfirm,
  onClose,
}: Props) {
  const { t } = useI18n()
  const [password, setPassword] = useState('')
  const [code, setCode] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const blank = submitted && checkFilled(password) !== null
  const passwordError = blank
    ? (t.errors.fields.is_blank ?? null)
    : passwordFieldError(error, 'password', t)
  const wrongCode =
    error instanceof ApiError && error.code === 'invalid_two_factor_code'
      ? (t.errors.codes.invalid_two_factor_code ?? null)
      : null
  const codeError =
    withCode && submitted && code.trim() === '' ? (t.errors.fields.is_blank ?? null) : wrongCode

  const close = () => {
    setPassword('')
    setCode('')
    setSubmitted(false)
    setError(null)
    onClose()
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (checkFilled(password) || (withCode && code.trim() === '')) return
    setBusy(true)
    try {
      await onConfirm(password, code.trim())
      setPassword('')
      setCode('')
      setSubmitted(false)
    } catch (failure) {
      endSessionOn401(failure)
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={open}
      title={title}
      onClose={close}
      busy={busy}
      actions={
        <button
          type="submit"
          form={id}
          className={`btn small ${destructive ? 'destructive' : 'solid'}`}
          disabled={busy}
        >
          {busy && <span className="spinner" aria-hidden />}
          {confirm}
        </button>
      }
    >
      <p>{text}</p>
      <form id={id} className="dialog-form" onSubmit={submit} noValidate>
        {wrongCode === null && isFormError(error, ['password', 'code']) && (
          <p className="alert" role="alert">
            <WarningIcon size={20} weight="duotone" aria-hidden />
            {errorMessage(error, t)}
          </p>
        )}
        <input type="email" autoComplete="username" value={email} readOnly hidden />
        <PasswordField
          id={`${id}-password`}
          label={t.security.password}
          value={password}
          onChange={(value) => {
            setPassword(value)
            setError(null)
          }}
          autoComplete="current-password"
          error={passwordError}
        />
        {withCode && (
          <div className="field">
            <label htmlFor={`${id}-code`}>{t.auth.code}</label>
            <input
              id={`${id}-code`}
              className="code-input"
              aria-required
              autoComplete="one-time-code"
              maxLength={32}
              spellCheck={false}
              autoCapitalize="none"
              value={code}
              aria-invalid={codeError !== null}
              aria-describedby={[`${id}-code-hint`, codeError && `${id}-code-error`]
                .filter(Boolean)
                .join(' ')}
              onChange={(event) => {
                setCode(event.target.value)
                setError(null)
              }}
            />
            <p className="hint" id={`${id}-code-hint`}>
              {t.auth.codeHint}
            </p>
            <FieldError id={`${id}-code-error`} message={codeError} />
          </div>
        )}
      </form>
    </Dialog>
  )
}
