import { CaretDownIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { TypeBadge } from '@/features/pokedex/ui/TypeBadge'
import type { LearnedMove } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'

interface Props {
  moves: LearnedMove[]
  /** Shows the level each move is learned at. */
  byLevel: boolean
  pokemonTypes: string[]
}

/**
 * The moves on a phone: a table of seven columns would scroll sideways and cut its types. Each move is
 * a row of its own, its name first, then its type, its category and its figures; a tap shows its effect.
 */
export function MovesList({ moves, byLevel, pokemonTypes }: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)

  return (
    <ul className="moves-list">
      {moves.map((move) => {
        const key = `${move.slug}-${move.level ?? ''}`
        const expanded = open === key
        const stab = move.category !== 'status' && pokemonTypes.includes(move.type)
        const detailsId = `move-${key}`
        return (
          <li key={key} className={expanded ? 'open' : undefined}>
            <button
              type="button"
              className="move-row"
              aria-expanded={expanded}
              aria-controls={expanded ? detailsId : undefined}
              onClick={() => setOpen(expanded ? null : key)}
            >
              {byLevel && (
                <span className="move-level">
                  <span className="move-label">{t.moves.head.level}</span>
                  {move.level === 0 ? t.moves.evolve : (move.level ?? '—')}
                </span>
              )}
              <span className="move-main">
                <span className="move-name">
                  {move.name}
                  {stab && (
                    <span className="stab" title={t.moves.stabTitle}>
                      {t.moves.stab}
                    </span>
                  )}
                </span>
                <span className="move-kind">
                  <TypeBadge type={move.type} />
                  <span className="move-category">
                    <span className={`category-dot ${move.category}`} aria-hidden />
                    {t.moves.categories[move.category]}
                  </span>
                </span>
                <span className="move-figures">
                  <Figure label={t.moves.head.power} value={move.power ?? '—'} />
                  <Figure
                    label={t.moves.head.accuracy}
                    value={move.accuracy === null ? '—' : `${move.accuracy} %`}
                  />
                  <Figure label={t.moves.head.pp} value={move.pp ?? '—'} />
                </span>
              </span>
              <CaretDownIcon className="chevron" size={16} weight="bold" aria-hidden />
            </button>
            {expanded && (
              <p id={detailsId} className="move-effect">
                {move.description ?? '—'}
                {move.priority !== 0 && (
                  <span className="badge">
                    {move.priority > 0 ? '+' : ''}
                    {move.priority}
                  </span>
                )}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Figure({ label, value }: { label: string; value: string | number }) {
  return (
    <span className="move-figure">
      <span className="move-label">{label}</span>
      {value}
    </span>
  )
}
