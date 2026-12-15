import type { CSSProperties } from 'react'

interface Props {
  checked: boolean
  onChange: () => void
  label: string
  title?: string
  /** The colour of the switch when on. */
  color?: string
}

export function Switch({ checked, onChange, label, title, color }: Props) {
  return (
    <button
      type="button"
      role="switch"
      className="switch"
      aria-checked={checked}
      title={title}
      onClick={onChange}
      style={color ? ({ '--switch': color } as CSSProperties) : undefined}
    >
      {label}
    </button>
  )
}
