import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useI18n } from '@/shared/i18n/i18n'
import { FieldError } from '@/shared/ui/FieldError'

interface Props {
  id: string
  value: string
  onChange: (value: string) => void
  autoComplete: 'current-password' | 'new-password'
  error: string | null
  hint?: string
  label?: string
}

export function PasswordField({ id, value, onChange, autoComplete, error, hint, label }: Props) {
  const { t } = useI18n()
  const [visible, setVisible] = useState(false)
  const described = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ')

  return (
    <div className="field">
      <label htmlFor={id}>{label ?? t.auth.password}</label>
      <div className="password">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-required
          maxLength={4096}
          autoComplete={autoComplete}
          value={value}
          aria-invalid={error !== null}
          aria-describedby={described || undefined}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="icon-btn"
          aria-label={visible ? t.auth.hidePassword : t.auth.showPassword}
          aria-pressed={visible}
          onClick={() => setVisible(!visible)}
        >
          {visible ? (
            <EyeSlashIcon size={20} weight="duotone" aria-hidden />
          ) : (
            <EyeIcon size={20} weight="duotone" aria-hidden />
          )}
        </button>
      </div>
      {hint && (
        <p className="hint" id={`${id}-hint`}>
          {hint}
        </p>
      )}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  )
}
