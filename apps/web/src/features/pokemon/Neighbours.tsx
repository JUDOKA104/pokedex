import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link, useNavigate } from 'react-router'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { Neighbour } from '@/shared/api/types'
import { getLocale, useI18n } from '@/shared/i18n/i18n'
import { dexNumber } from '@/shared/lib/text'
import { prefetchDetails } from './details'

interface Props {
  previous: Neighbour | null
  next: Neighbour | null
  shiny: boolean
}

/** The species before and after, also on the arrow keys of the keyboard. */
export function Neighbours({ previous, next, shiny }: Props) {
  const { t, path } = useI18n()
  const navigate = useNavigate()

  useEffect(() => {
    for (const neighbour of [previous, next]) {
      if (neighbour) prefetchDetails(neighbour.id, getLocale())
    }
    const move = (event: KeyboardEvent) => {
      const typing = (event.target as Element | null)?.closest(
        'input, textarea, select, [contenteditable], [role="menu"], dialog',
      )
      if (typing || event.altKey || event.ctrlKey || event.metaKey) return
      const target = event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : null
      if (target) navigate(path(`/pokemon/${target.slug}`))
    }
    document.addEventListener('keydown', move)
    return () => document.removeEventListener('keydown', move)
  }, [navigate, next, path, previous])

  return (
    <nav className="neighbours" aria-label={t.detail.neighbours}>
      {previous && (
        <NeighbourLink
          neighbour={previous}
          shiny={shiny}
          label={t.detail.previous}
          side="previous"
        />
      )}
      {next && <NeighbourLink neighbour={next} shiny={shiny} label={t.detail.next} side="next" />}
    </nav>
  )
}

interface LinkProps {
  neighbour: Neighbour
  shiny: boolean
  label: string
  side: 'previous' | 'next'
}

function NeighbourLink({ neighbour, shiny, label, side }: LinkProps) {
  const { path } = useI18n()
  const { byId } = usePokedex()
  const entry = byId.get(neighbour.id)
  const picture = entry ? stillSprite(entry, shiny) : null

  return (
    <Link to={path(`/pokemon/${neighbour.slug}`)} className={side}>
      {side === 'previous' && <CaretLeftIcon size={16} weight="bold" aria-hidden />}
      {picture && <img src={picture} alt="" width={32} height={32} />}
      {/* Read before the visible text, which a voice command can then say to follow the link. */}
      <span className="sr-only">{label} : </span>
      <span>
        <small>{entry && dexNumber(entry.species)}</small> {neighbour.name}
      </span>
      {side === 'next' && <CaretRightIcon size={16} weight="bold" aria-hidden />}
    </Link>
  )
}
