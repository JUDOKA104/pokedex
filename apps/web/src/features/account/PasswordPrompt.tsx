import { WarningIcon } from '@phosphor-icons/react'
import { useState, type FormEvent, type ReactNode } from 'react'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { Dialog } from '@/shared/ui/Dialog'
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
  onConfirm: (password: string) => Promise<void>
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
  onConfirm,
  onClose,
}: Props) {
  const { t } = useI18n()
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)

  const blank = submitted && checkFilled(password) !== null
  const passwordError = blank
    ? (t.errors.fields.is_blank ?? null)
    : passwordFieldError(error, 'password', t)

  const close = () => {
    setPassword('')
    setSubmitted(false)
    setError(null)
    onClose()
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (checkFilled(password)) return
    setBusy(true)
    try {
      await onConfirm(password)
      setPassword('')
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
        {isFormError(error, ['password']) && (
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
      </form>
    </Dialog>
  )
}
