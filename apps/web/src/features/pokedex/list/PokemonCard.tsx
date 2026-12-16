import { CheckIcon, PlusIcon } from '@phosphor-icons/react'
import { memo, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from 'react'
import { Link } from 'react-router'
import type { PokemonSummary } from '@/shared/api/types'
import { dexNumber } from '@/shared/lib/text'
import { useI18n } from '@/shared/i18n/i18n'
import { animatedSprite, stillSprite } from '../display'
import { typeColor } from '../typeColors'
import { FormBadge } from '../ui/FormBadge'
import { Sprite } from '../ui/Sprite'
import { TypeBadges } from '../ui/TypeBadges'

interface Props {
  entry: PokemonSummary
  shiny: boolean
  animated: boolean
  inTeam: boolean
  onToggleTeam: (entry: PokemonSummary) => void
  /** Opens the menu of the card, at the pointer or under the card. */
  onMenu: (entry: PokemonSummary, x: number, y: number) => void
  onIntent: (entry: PokemonSummary) => void
  /** One of the first cards, on screen at once: its picture loads first, not when it scrolls into view. */
  priority?: boolean
}

/**
 * A form in the grid. Hovered, it comes alive (its animated sprite, at the size of its artwork); right
 * click or the context menu key opens its actions; the round button adds it to the team.
 */
export const PokemonCard = memo(function PokemonCard({
  entry,
  shiny,
  animated,
  inTeam,
  onToggleTeam,
  onMenu,
  onIntent,
  priority = false,
}: Props) {
  const { t, locale, path } = useI18n()
  const [hovered, setHovered] = useState(false)
  const name = entry.names[locale]
  const still = stillSprite(entry, shiny)
  const moving = animatedSprite(entry, shiny)
  const showMoving = moving !== null && (animated || hovered)

  const openMenu = (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    onMenu(entry, event.clientX, event.clientY)
  }
  const openMenuFromKeyboard = (event: KeyboardEvent<HTMLAnchorElement>) => {
    if (event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      event.preventDefault()
      const box = event.currentTarget.getBoundingClientRect()
      onMenu(entry, box.left + 16, box.top + 56)
    }
  }

  return (
    <li className="card-cell">
      <Link
        to={path(`/pokemon/${entry.slug}`)}
        className="card"
        style={{ '--c': typeColor(entry.types[0]) } as CSSProperties}
        onContextMenu={openMenu}
        onKeyDown={openMenuFromKeyboard}
        onPointerEnter={(event) => {
          onIntent(entry)
          if (event.pointerType !== 'touch') setHovered(true)
        }}
        onPointerLeave={() => setHovered(false)}
        onFocus={() => onIntent(entry)}
      >
        <span className="card-no" aria-hidden>
          {String(entry.species).padStart(3, '0')}
        </span>
        {entry.kind !== 'default' && (
          <span className="card-tag">
            <FormBadge kind={entry.kind} />
          </span>
        )}
        <span className={`card-pic${showMoving ? ' moving' : ''}`}>
          {still && (
            <img
              className="still"
              src={still}
              alt=""
              width={150}
              height={150}
              loading={priority ? 'eager' : 'lazy'}
              fetchPriority={priority ? 'high' : 'auto'}
              decoding="async"
            />
          )}
          {showMoving && (
            <Sprite
              className="moving"
              src={moving}
              loading={animated ? 'lazy' : 'eager'}
              onLoad={(event) => (event.currentTarget.dataset.ready = 'true')}
            />
          )}
        </span>
        <span className="card-body">
          {/* The spaces keep the name of the link readable: "N° 0025 Pikachu Electric". */}
          <span className="card-number">N° {dexNumber(entry.species)}</span>{' '}
          <span className="card-name">{name}</span> <TypeBadges types={entry.types} />
        </span>
      </Link>
      <button
        type="button"
        className="card-add"
        aria-pressed={inTeam}
        aria-label={inTeam ? t.card.quickRemove(name) : t.card.quickAdd(name)}
        title={inTeam ? t.card.inTeam : t.card.addToTeam}
        onClick={() => onToggleTeam(entry)}
      >
        {inTeam ? (
          <CheckIcon size={16} weight="bold" aria-hidden />
        ) : (
          <PlusIcon size={16} weight="bold" aria-hidden />
        )}
      </button>
    </li>
  )
})
