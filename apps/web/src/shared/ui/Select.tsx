import { CaretDownIcon } from '@phosphor-icons/react'
import type { SelectHTMLAttributes } from 'react'

type Props = SelectHTMLAttributes<HTMLSelectElement> & { label: string }

/** A native select (accessible and familiar on every device), styled like the other controls. */
export function Select({ label, id, children, ...props }: Props) {
  return (
    <span className="select">
      <label htmlFor={id} className="sr-only">
        {label}
      </label>
      <select id={id} {...props}>
        {children}
      </select>
      <CaretDownIcon size={18} weight="bold" aria-hidden />
    </span>
  )
}
