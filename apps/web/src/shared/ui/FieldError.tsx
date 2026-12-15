import { WarningCircleIcon } from '@phosphor-icons/react'

/** The message under a refused field: in the design of the app, never the bubble of the browser. */
export function FieldError({ id, message }: { id: string; message: string | null }) {
  if (message === null) {
    return null
  }

  return (
    <p className="error" id={id}>
      <WarningCircleIcon size={16} weight="fill" aria-hidden />
      {message}
    </p>
  )
}
