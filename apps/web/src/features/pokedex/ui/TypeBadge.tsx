import type { CSSProperties } from 'react'
import { useI18n } from '@/shared/i18n/i18n'
import { usePokedex } from '../pokedex'
import { typeColor } from '../typeColors'
import './badges.css'

interface Props {
  type: string
  size?: 'medium' | 'large'
}

/** A type, with its official icon (served by the API) and its colour. */
export function TypeBadge({ type, size = 'medium' }: Props) {
  const { typeBySlug } = usePokedex()
  const { locale } = useI18n()
  const info = typeBySlug.get(type)
  const icon = size === 'large' ? 30 : 22

  return (
    <span className={`type-badge ${size}`} style={{ '--c': typeColor(type) } as CSSProperties}>
      {info?.icon && <img src={info.icon} alt="" width={icon} height={icon} />}
      {info?.names[locale] ?? type}
    </span>
  )
}
