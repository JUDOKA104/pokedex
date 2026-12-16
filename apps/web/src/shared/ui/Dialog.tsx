import { useEffect, useRef, type ReactNode } from 'react'
import { useI18n } from '@/shared/i18n/i18n'
import './dialog.css'

interface Props {
  open: boolean
  title: string
  children: ReactNode
  /** The buttons; the dialog adds Cancel before them. */
  actions: ReactNode
  onClose: () => void
  /** While an action runs, the dialog stays open. */
  busy?: boolean
  /** Without Cancel: when the actions are the only way on (codes to keep, shown once). */
  hideCancel?: boolean
}

/**
 * A question asked inside the page, in the design of the app, never a window of the browser.
 * The native modal dialog keeps the focus inside, makes the page behind inert and closes on Escape.
 */
export function Dialog({
  open,
  title,
  children,
  actions,
  onClose,
  busy = false,
  hideCancel = false,
}: Props) {
  const { t } = useI18n()
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
      // A click on the backdrop lands on the dialog itself, outside its card.
      onClick={(event) => event.target === event.currentTarget && !busy && onClose()}
    >
      {open && (
        <div className="dialog-card">
          <h2 id="dialog-title">{title}</h2>
          {children}
          <div className="dialog-actions">
            {!hideCancel && (
              <button type="button" className="btn small" onClick={onClose} disabled={busy}>
                {t.common.cancel}
              </button>
            )}
            {actions}
          </div>
        </div>
      )}
    </dialog>
  )
}
