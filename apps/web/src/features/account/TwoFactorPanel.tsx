import { CopyIcon, KeyIcon, ShieldCheckIcon, WarningIcon } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { ApiError } from '@/shared/api/client'
import { errorMessage } from '@/shared/api/errorMessage'
import type { Account, TwoFactorSetUp } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { Dialog } from '@/shared/ui/Dialog'
import { FieldError } from '@/shared/ui/FieldError'
import { QrCode } from '@/shared/ui/QrCode'
import { BackupCodes } from './BackupCodes'
import { PasswordPrompt } from './PasswordPrompt'
import { disableTwoFactor, enableTwoFactor, replaceBackupCodes, setUpTwoFactor } from './session'

/** Which dialog is open: each step of turning it on, new backup codes, or turning it off. */
type Step =
  | { name: 'closed' }
  | { name: 'password' }
  | { name: 'scan'; setUp: TwoFactorSetUp }
  | { name: 'codes'; codes: string[]; enabled: boolean }
  | { name: 'newCodes' }
  | { name: 'disable' }

export function TwoFactorPanel({ account }: { account: Account }) {
  const { t } = useI18n()
  const [step, setStep] = useState<Step>({ name: 'closed' })
  const close = () => setStep({ name: 'closed' })

  return (
    <section className="panel account-security" aria-labelledby="two-factor-title">
      <div className="panel-head">
        <h2 id="two-factor-title">{t.security.twoFactorTitle}</h2>
        <p>{t.security.twoFactorText}</p>
      </div>
      <p className="account-current">
        <span>{t.security.twoFactorTitle}</span>
        <strong className={account.twoFactor ? 'state on' : 'state'}>
          {account.twoFactor && <ShieldCheckIcon size={18} weight="duotone" aria-hidden />}
          {account.twoFactor ? t.security.on : t.security.off}
        </strong>
        {account.twoFactor && <span>{t.security.backupLeft(account.backupCodes)}</span>}
      </p>
      <div className="account-submit">
        {account.twoFactor ? (
          <>
            <button
              type="button"
              className="btn small"
              onClick={() => setStep({ name: 'newCodes' })}
            >
              <KeyIcon size={18} weight="duotone" aria-hidden />
              {t.security.newCodes}
            </button>
            <button
              type="button"
              className="btn small danger"
              onClick={() => setStep({ name: 'disable' })}
            >
              {t.security.disable}
            </button>
          </>
        ) : (
          <button
            type="button"
            className="btn small solid"
            onClick={() => setStep({ name: 'password' })}
          >
            <ShieldCheckIcon size={18} weight="duotone" aria-hidden />
            {t.security.enable}
          </button>
        )}
      </div>

      <PasswordPrompt
        open={step.name === 'password'}
        id="two-factor-start"
        title={t.security.setUpTitle}
        text={t.security.setUpPassword}
        email={account.email}
        confirm={t.security.next}
        onConfirm={async (password) =>
          setStep({ name: 'scan', setUp: await setUpTwoFactor(password) })
        }
        onClose={close}
      />
      {step.name === 'scan' && (
        <ScanDialog
          setUp={step.setUp}
          onEnabled={(codes) => setStep({ name: 'codes', codes, enabled: true })}
          onClose={close}
        />
      )}
      <PasswordPrompt
        open={step.name === 'newCodes'}
        id="two-factor-codes"
        title={t.security.newCodes}
        text={t.security.newCodesText}
        email={account.email}
        confirm={t.security.newCodesConfirm}
        withCode
        onConfirm={async (password, code) =>
          setStep({
            name: 'codes',
            codes: await replaceBackupCodes(password, code),
            enabled: false,
          })
        }
        onClose={close}
      />
      <PasswordPrompt
        open={step.name === 'disable'}
        id="two-factor-disable"
        title={t.security.disableTitle}
        text={t.security.disableText}
        email={account.email}
        confirm={t.security.disable}
        destructive
        withCode
        onConfirm={async (password, code) => {
          await disableTwoFactor(password, code)
          close()
          showToast({ message: t.security.disabled })
        }}
        onClose={close}
      />
      <Dialog
        open={step.name === 'codes'}
        title={t.security.backupTitle}
        onClose={close}
        hideCancel
        actions={
          <button
            type="button"
            className="btn small solid"
            onClick={() => {
              if (step.name === 'codes' && step.enabled) showToast({ message: t.security.enabled })
              close()
            }}
          >
            {t.security.kept}
          </button>
        }
      >
        <p>{t.security.backupText}</p>
        {step.name === 'codes' && <BackupCodes codes={step.codes} />}
      </Dialog>
    </section>
  )
}

/** Scan the QR code (or type the key), then type the first code the app shows. */
function ScanDialog({
  setUp,
  onEnabled,
  onClose,
}: {
  setUp: TwoFactorSetUp
  onEnabled: (codes: string[]) => void
  onClose: () => void
}) {
  const { t } = useI18n()
  const [code, setCode] = useState('')
  const [error, setError] = useState<unknown>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  const wrongCode =
    error instanceof ApiError && error.code === 'invalid_two_factor_code'
      ? (t.errors.codes.invalid_two_factor_code ?? null)
      : null
  const blank = error === 'blank' ? (t.errors.fields.is_blank ?? null) : null
  const fieldMessage = blank ?? wrongCode

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (code.trim() === '') {
      setError('blank')
      return
    }
    setBusy(true)
    setError(null)
    try {
      onEnabled(await enableTwoFactor(code.trim()))
    } catch (failure) {
      setError(failure)
      setBusy(false)
    }
  }

  // The key reads better in groups of four, as the apps show it.
  const key = setUp.secret.replace(/(.{4})/g, '$1 ').trim()

  return (
    <Dialog
      open
      title={t.security.setUpTitle}
      onClose={onClose}
      busy={busy}
      actions={
        <button type="submit" form="two-factor-scan" className="btn small solid" disabled={busy}>
          {busy && <span className="spinner" aria-hidden />}
          {t.security.confirm}
        </button>
      }
    >
      <p>{t.security.scan}</p>
      <div className="two-factor-scan">
        <QrCode value={setUp.uri} label={t.security.qrLabel} failed={t.security.qrFailed} />
        <div className="two-factor-key">
          <span>{t.security.secret}</span>
          <code>{key}</code>
          <button
            type="button"
            className="btn small"
            onClick={() =>
              navigator.clipboard.writeText(setUp.secret).then(
                () => setCopied(true),
                () => setCopied(false),
              )
            }
          >
            <CopyIcon size={18} weight="duotone" aria-hidden />
            {copied ? t.security.copied : t.security.copy}
          </button>
        </div>
      </div>
      <form id="two-factor-scan" className="dialog-form" onSubmit={submit} noValidate>
        {error !== null && fieldMessage === null && (
          <p className="alert" role="alert">
            <WarningIcon size={20} weight="duotone" aria-hidden />
            {errorMessage(error, t)}
          </p>
        )}
        <div className="field">
          <label htmlFor="two-factor-code">{t.security.firstCode}</label>
          <input
            id="two-factor-code"
            className="code-input"
            aria-required
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            spellCheck={false}
            value={code}
            aria-invalid={fieldMessage !== null}
            aria-describedby={fieldMessage ? 'two-factor-code-error' : undefined}
            onChange={(event) => {
              setCode(event.target.value)
              setError(null)
            }}
          />
          <FieldError id="two-factor-code-error" message={fieldMessage} />
        </div>
      </form>
    </Dialog>
  )
}
