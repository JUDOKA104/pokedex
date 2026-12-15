import { GlobeSimpleIcon, LightningIcon, StackIcon, StarIcon } from '@phosphor-icons/react'
import type { FormKind } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import './badges.css'

const ICONS = {
  mega: LightningIcon,
  gigantamax: StackIcon,
  regional: GlobeSimpleIcon,
  other: StarIcon,
}

/** What makes a form special: Mega Evolution, Gigantamax, regional or other. Nothing for a default form. */
export function FormBadge({ kind }: { kind: FormKind }) {
  const { t } = useI18n()
  if (kind === 'default') {
    return null
  }
  const Icon = ICONS[kind]

  return (
    <span className={`badge ${kind}`}>
      <Icon size={14} weight="duotone" aria-hidden />
      {t.kinds[kind]}
    </span>
  )
}
