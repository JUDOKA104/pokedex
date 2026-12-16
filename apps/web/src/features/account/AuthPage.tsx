import { WarningIcon } from '@phosphor-icons/react'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError } from '@/shared/api/client'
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
  // Two-factor sign-in: the password was right, the API asks for the code of the app.
  const [askingCode, setAskingCode] = useState(false)
  const [code, setCode] = useState('')
  const form = useRef<HTMLFormElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const signingUp = mode === 'signUp'
  const title = askingCode ? t.auth.codeTitle : signingUp ? t.auth.signUpTitle : t.auth.signInTitle

  useEffect(() => {
    document.title = `${title} · Pokédex`
  }, [title])

  if (account && !busy) {
    return <Navigate to={next} replace />
  }

  const submitCode = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    if (code.trim() === '') {
      setError('blank')
      codeInput.current?.focus()
      return
    }
    setBusy(true)
    try {
      await signIn(email.trim(), password, remember, code.trim())
      showToast({ message: t.auth.welcome })
      navigate(next, { replace: true })
    } catch (failure) {
      setError(failure)
      setBusy(false)
      codeInput.current?.focus()
    }
  }

  const backToCredentials = () => {
    setAskingCode(false)
    setCode('')
    setPassword('')
    setError(null)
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
      setBusy(false)
      if (failure instanceof ApiError && failure.code === 'two_factor_required') {
        setAskingCode(true)
        requestAnimationFrame(() => codeInput.current?.focus())
        return
      }
      setError(failure)
    }
  }

  if (askingCode) {
    const wrongCode =
      error instanceof ApiError && error.code === 'invalid_two_factor_code'
        ? (t.errors.codes.invalid_two_factor_code ?? null)
        : null
    const codeError = error === 'blank' ? (t.errors.fields.is_blank ?? null) : wrongCode
    const otherError = error !== null && codeError === null ? errorMessage(error, t) : null

    return (
      <div className="container auth">
        <form className="panel auth-card" onSubmit={submitCode} noValidate>
          <h1>{title}</h1>
          <p className="auth-text">{t.auth.codeText}</p>
          {otherError && (
            <p className="alert" role="alert">
              <WarningIcon size={20} weight="duotone" aria-hidden />
              {otherError}
            </p>
          )}
          <input type="email" autoComplete="username" value={email} readOnly hidden />
          <div className="field">
            <label htmlFor="auth-code">{t.auth.code}</label>
            <input
              ref={codeInput}
              id="auth-code"
              className="code-input"
              aria-required
              autoComplete="one-time-code"
              maxLength={32}
              spellCheck={false}
              autoCapitalize="none"
              value={code}
              aria-invalid={codeError !== null}
              aria-describedby={['auth-code-hint', codeError && 'auth-code-error']
                .filter(Boolean)
                .join(' ')}
              onChange={(event) => {
                setCode(event.target.value)
                setError(null)
              }}
            />
            <p className="hint" id="auth-code-hint">
              {t.auth.codeHint}
            </p>
            <FieldError id="auth-code-error" message={codeError} />
          </div>
          <button type="submit" className="btn solid block" disabled={busy}>
            {busy && <span className="spinner" aria-hidden />}
            {t.auth.submitCode}
          </button>
          <p className="auth-switch">
            <button type="button" className="linkish" onClick={backToCredentials}>
              {t.auth.back}
            </button>
          </p>
        </form>
      </div>
    )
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
