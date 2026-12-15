import { WarningIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { errorMessage, fieldError } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { FieldError } from '@/shared/ui/FieldError'
import { checkCredentials } from './credentials'
import { safeNext } from './safeNext'
import { PasswordField } from './PasswordField'
import { signIn, signUp, useAccount } from './session'
import './auth.css'

interface Props {
  mode: 'signIn' | 'signUp'
}

export function AuthPage({ mode }: Props) {
  const { t, locale, path } = useI18n()
  const account = useAccount()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const next = safeNext(params.get('next'), path('/'))
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [remember, setRemember] = useState(true)
  const [error, setError] = useState<unknown>(null)
  const [submitted, setSubmitted] = useState(false)
  const [busy, setBusy] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const signingUp = mode === 'signUp'
  const title = signingUp ? t.auth.signUpTitle : t.auth.signInTitle

  useEffect(() => {
    document.title = `${title} · Pokédex`
  }, [title])

  if (account && !busy) {
    return <Navigate to={next} replace />
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setSubmitted(true)
    setError(null)
    if (Object.keys(checkCredentials(email, password, signingUp)).length > 0) {
      // The first wrong field takes the focus, its message read by screen readers.
      requestAnimationFrame(() =>
        form.current?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(),
      )
      return
    }
    setBusy(true)
    try {
      if (signingUp) {
        await signUp(email.trim(), password, locale)
      } else {
        await signIn(email.trim(), password, remember)
      }
      showToast({ message: signingUp ? t.auth.created : t.auth.welcome })
      navigate(next, { replace: true })
    } catch (failure) {
      setError(failure)
      setBusy(false)
    }
  }

  // Until the first submit, nothing is wrong yet; afterwards, the messages follow the typing.
  const local = submitted ? checkCredentials(email, password, signingUp) : {}
  const message = (code: string | undefined) => (code ? (t.errors.fields[code] ?? null) : null)
  const emailError = message(local.email) ?? fieldError(error, 'email', t)
  const passwordError = message(local.password) ?? fieldError(error, 'password', t)
  const formError = error !== null && !emailError && !passwordError ? errorMessage(error, t) : null
  const other = path(signingUp ? '/login' : '/register')
  const otherLink = params.has('next') ? `${other}?next=${encodeURIComponent(next)}` : other

  return (
    <div className="container auth">
      <form ref={form} className="panel auth-card" onSubmit={submit} noValidate>
        <h1>{title}</h1>
        <p className="auth-text">{signingUp ? t.auth.signUpText : t.auth.signInText}</p>
        {formError && (
          <p className="alert" role="alert">
            <WarningIcon size={20} weight="duotone" aria-hidden />
            {formError}
          </p>
        )}
        <div className="field">
          <label htmlFor="auth-email">{t.auth.email}</label>
          <input
            id="auth-email"
            type="email"
            aria-required
            maxLength={180}
            autoComplete={signingUp ? 'email' : 'username'}
            inputMode="email"
            spellCheck={false}
            value={email}
            aria-invalid={emailError !== null}
            aria-describedby={emailError ? 'auth-email-error' : undefined}
            onChange={(event) => {
              setEmail(event.target.value)
              setError(null)
            }}
          />
          <FieldError id="auth-email-error" message={emailError} />
        </div>
        <PasswordField
          id="auth-password"
          value={password}
          onChange={(value) => {
            setPassword(value)
            setError(null)
          }}
          autoComplete={signingUp ? 'new-password' : 'current-password'}
          error={passwordError}
          hint={signingUp ? t.auth.passwordHint : undefined}
        />
        {!signingUp && (
          <label className="check">
            <input
              type="checkbox"
              checked={remember}
              onChange={(event) => setRemember(event.target.checked)}
            />
            {t.auth.remember}
          </label>
        )}
        <button type="submit" className="btn solid block" disabled={busy}>
          {busy && <span className="spinner" aria-hidden />}
          {signingUp ? t.auth.submitSignUp : t.auth.submitSignIn}
        </button>
        <p className="auth-switch">
          {signingUp ? t.auth.haveAccount : t.auth.noAccount}{' '}
          <Link to={otherLink} replace>
            {signingUp ? t.nav.signIn : t.nav.signUp}
          </Link>
        </p>
        {signingUp && (
          <p className="auth-privacy">
            {t.auth.privacy} <Link to={path('/privacy')}>{t.legal.privacyLink}</Link>
          </p>
        )}
      </form>
    </div>
  )
}
