import { PlusIcon, XIcon } from '@phosphor-icons/react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { stillSprite } from '@/features/pokedex/display'
import { typeColor } from '@/features/pokedex/typeColors'
import { TypeBadges } from '@/features/pokedex/ui/TypeBadges'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { MAX_MEMBERS } from './teams'

interface Props {
  members: PokemonSummary[]
  shiny: boolean
  /** Without it, the team is read only (a shared team). */
  onRemove?: (entry: PokemonSummary) => void
}

export function TeamSlots({ members, shiny, onRemove }: Props) {
  const { t, locale, path } = useI18n()
  const free = onRemove ? MAX_MEMBERS - members.length : 0

  return (
    <ul className="team-grid">
      {members.map((entry) => {
        const picture = stillSprite(entry, shiny)
        return (
          <li
            key={entry.id}
            className="slot"
            style={{ '--c': typeColor(entry.types[0]) } as CSSProperties}
          >
            <Link to={path(`/pokemon/${entry.slug}`)}>
              <span className="slot-sprite">
                {picture && <img src={picture} alt="" width={130} height={130} />}
              </span>
              <b>{entry.names[locale]}</b>
              <TypeBadges types={entry.types} />
            </Link>
            {onRemove && (
              <button
                type="button"
                className="icon-btn slot-remove"
                aria-label={t.team.remove(entry.names[locale])}
                onClick={() => onRemove(entry)}
              >
                <XIcon size={18} weight="bold" aria-hidden />
              </button>
            )}
          </li>
        )
      })}
      {Array.from({ length: free }, (_, index) => (
        <li key={`free-${index}`}>
          <Link to={path('/')} className="slot add">
            <PlusIcon size={28} weight="bold" aria-hidden />
            {t.team.slotEmpty}
          </Link>
        </li>
      ))}
    </ul>
  )
}
