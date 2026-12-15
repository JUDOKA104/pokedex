import { CaretDownIcon, CaretUpIcon } from '@phosphor-icons/react'
import { Fragment, useState } from 'react'
import { TypeBadge } from '@/features/pokedex/ui/TypeBadge'
import type { LearnedMove } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import type { MoveFilters, MoveSort } from './moves'

interface Props {
  moves: LearnedMove[]
  filters: MoveFilters
  pokemonTypes: string[]
  onSort: (sort: MoveSort) => void
}

export function MovesTable({ moves, filters, pokemonTypes, onSort }: Props) {
  const { t } = useI18n()
  const [open, setOpen] = useState<string | null>(null)
  const columns: MoveSort[] = [
    ...(filters.method === 'level-up' ? (['level'] as const) : []),
    'name',
    'type',
    'category',
    'power',
    'accuracy',
    'pp',
  ]

  return (
    <div className="moves-scroll">
      <table className="moves-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column}
                scope="col"
                className={column}
                aria-sort={
                  filters.sort === column
                    ? filters.descending
                      ? 'descending'
                      : 'ascending'
                    : undefined
                }
              >
                <button type="button" onClick={() => onSort(column)}>
                  {t.moves.head[column]}
                  {filters.sort === column &&
                    (filters.descending ? (
                      <CaretDownIcon size={12} weight="bold" aria-hidden />
                    ) : (
                      <CaretUpIcon size={12} weight="bold" aria-hidden />
                    ))}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {moves.map((move) => {
            const key = `${move.slug}-${move.level ?? ''}`
            const expanded = open === key
            const stab = move.category !== 'status' && pokemonTypes.includes(move.type)
            return (
              <Fragment key={key}>
                <tr className={expanded ? 'open' : undefined}>
                  {filters.method === 'level-up' && (
                    <td className="level">
                      {move.level === 0 ? t.moves.evolve : (move.level ?? '—')}
                    </td>
                  )}
                  <th scope="row" className="name">
                    <button
                      type="button"
                      aria-expanded={expanded}
                      title={t.moves.hint}
                      onClick={() => setOpen(expanded ? null : key)}
                    >
                      {move.name}
                      {stab && (
                        <span className="stab" title={t.moves.stabTitle}>
                          {t.moves.stab}
                        </span>
                      )}
                      <CaretDownIcon className="chevron" size={14} weight="bold" aria-hidden />
                    </button>
                  </th>
                  <td className="type">
                    <TypeBadge type={move.type} />
                  </td>
                  <td className="category">
                    <span className={`category-dot ${move.category}`} aria-hidden />
                    {t.moves.categories[move.category]}
                  </td>
                  <td className="power">{move.power ?? '—'}</td>
                  <td className="accuracy">
                    {move.accuracy === null ? '—' : `${move.accuracy} %`}
                  </td>
                  <td className="pp">{move.pp ?? '—'}</td>
                </tr>
                {expanded && (
                  <tr className="move-details">
                    <td colSpan={columns.length}>
                      {move.description ?? '—'}
                      {move.priority !== 0 && (
                        <span className="badge">
                          {move.priority > 0 ? '+' : ''}
                          {move.priority}
                        </span>
                      )}
                    </td>
                  </tr>
                )}
              </Fragment>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
