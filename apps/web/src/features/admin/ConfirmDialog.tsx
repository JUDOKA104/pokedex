import { WarningIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { Dialog } from '@/shared/ui/Dialog'

/** An action of the administration waiting to be confirmed. */
export interface Pending {
  title: string
  text: string
  confirm: string
  destructive: boolean
  run: () => Promise<void>
}

/** Asks before acting on an account or a shared team, in the page; then reloads the list. */
export function ConfirmDialog({
  pending,
  onClose,
  onDone,
}: {
  pending: Pending | null
  onClose: () => void
  onDone: () => void
}) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<unknown>(null)

  const close = () => {
    setError(null)
    onClose()
  }

  const confirm = async () => {
    if (!pending) return
    setBusy(true)
    setError(null)
    try {
      await pending.run()
      showToast({ message: t.admin.done })
      close()
      onDone()
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog
      open={pending !== null}
      title={pending?.title ?? ''}
      onClose={close}
      busy={busy}
      actions={
        <button
          type="button"
          className={`btn small ${pending?.destructive ? 'destructive' : 'solid'}`}
          onClick={confirm}
          disabled={busy}
        >
          {busy && <span className="spinner" aria-hidden />}
          {pending?.confirm}
        </button>
      }
    >
      <p>{pending?.text}</p>
      {error !== null && (
        <p className="alert" role="alert">
          <WarningIcon size={20} weight="duotone" aria-hidden />
          {errorMessage(error, t)}
        </p>
      )}
    </Dialog>
  )
}
