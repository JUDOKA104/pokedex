import {
  MagnifyingGlassIcon,
  SortAscendingIcon,
  SortDescendingIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useMemo, useState } from 'react'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { LearnMethod, MoveCategory, PokemonDetails } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'
import { Select } from '@/shared/ui/Select'
import {
  filterMoves,
  firstMethod,
  METHODS,
  MOVE_SORTS,
  type MoveFilters,
  type MoveSort,
} from './moves'
import { MovesList } from './MovesList'
import { MovesTable } from './MovesTable'
import './moves.css'

const PAGE = 10
const CATEGORIES: MoveCategory[] = ['physical', 'special', 'status']

/**
 * The moves of the latest game, by way of learning. A long list starts short: ten moves, then more
 * on demand. A search, a type, a category and the sortable headers find one fast.
 */
export function MovesPanel({ details }: { details: PokemonDetails }) {
  const { t, locale } = useI18n()
  const { typeBySlug } = usePokedex()
  // A phone gets a list, with a select to sort it: the table needs the width of a tablet.
  const phone = useMediaQuery('(max-width: 640px)')
  const moves = details.moves.list
  const [filters, setFilters] = useState<MoveFilters>(() => ({
    method: firstMethod(moves),
    query: '',
    type: null,
    category: null,
    sort: 'level',
    descending: false,
  }))
  const [shown, setShown] = useState(PAGE)
  const typeName = (slug: string) => typeBySlug.get(slug)?.names[locale] ?? slug
  const methods = METHODS.filter((method) => moves.some((move) => move.method === method))
  const types = [...new Set(moves.map((move) => move.type))].sort((a, b) =>
    typeName(a).localeCompare(typeName(b)),
  )
  const list = useMemo(
    () => filterMoves(moves, filters, (slug) => typeBySlug.get(slug)?.names[locale] ?? slug),
    [filters, locale, moves, typeBySlug],
  )
  const visible = list.slice(0, shown)

  const change = (patch: Partial<MoveFilters>) => {
    setFilters((current) => ({ ...current, ...patch }))
    setShown(PAGE)
  }
  // A new sort starts with what matters most: the strongest, the surest, the most PP.
  const startsDescending = (sort: MoveSort) => ['power', 'accuracy', 'pp'].includes(sort)
  const sortBy = (sort: MoveSort) =>
    change({
      sort,
      // A second click turns the order round.
      descending: filters.sort === sort ? !filters.descending : startsDescending(sort),
    })
  const sorts = MOVE_SORTS.filter((sort) => sort !== 'level' || filters.method === 'level-up')
  const selectMethod = (method: LearnMethod) =>
    change({ method, sort: method === 'level-up' ? 'level' : 'name', descending: false })
  const game = details.moves.game

  return (
    <section className="panel moves" aria-labelledby="moves-title">
      <div className="panel-head">
        <h2 id="moves-title">{t.moves.title}</h2>
        {game && (
          <p>
            {t.moves.note(moves.length, t.moves.games[game] ?? game)}
            {details.moves.from && <> · {t.moves.borrowed(details.moves.from)}</>}
          </p>
        )}
      </div>
      {moves.length === 0 ? (
        <p className="solo">{t.moves.noMoves}</p>
      ) : (
        <>
          {/* One way of learning only: the note above says it, there is nothing to choose. */}
          {methods.length > 1 && (
            <div
              className="seg moves-methods"
              role="group"
              aria-label={t.moves.title}
              data-count={methods.length}
            >
              {methods.map((method) => (
                <button
                  key={method}
                  type="button"
                  aria-pressed={filters.method === method}
                  onClick={() => selectMethod(method)}
                >
                  {t.moves.methods[method]}
                  <span className="count">
                    {moves.filter((move) => move.method === method).length}
                  </span>
                </button>
              ))}
            </div>
          )}
          <div className="moves-filters">
            <div className="moves-search">
              <MagnifyingGlassIcon size={18} weight="bold" aria-hidden />
              <label htmlFor="moves-query" className="sr-only">
                {t.moves.filter}
              </label>
              <input
                id="moves-query"
                type="search"
                autoComplete="off"
                placeholder={t.moves.filter}
                value={filters.query}
                onChange={(event) => change({ query: event.target.value })}
              />
              {filters.query !== '' && (
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t.list.clearSearch}
                  onClick={() => change({ query: '' })}
                >
                  <XIcon size={16} weight="bold" aria-hidden />
                </button>
              )}
            </div>
            <Select
              id="moves-type"
              label={t.moves.type}
              value={filters.type ?? ''}
              onChange={(event) =>
                change({ type: event.target.value === '' ? null : event.target.value })
              }
            >
              <option value="">{t.moves.allTypes}</option>
              {types.map((type) => (
                <option key={type} value={type}>
                  {typeName(type)}
                </option>
              ))}
            </Select>
            {phone && (
              <div className="moves-sort">
                <Select
                  id="moves-sort"
                  label={t.moves.sortBy}
                  value={filters.sort}
                  onChange={(event) => {
                    const sort = event.target.value as MoveSort
                    change({ sort, descending: startsDescending(sort) })
                  }}
                >
                  {sorts.map((sort) => (
                    <option key={sort} value={sort}>
                      {t.moves.sortLabel(t.moves.sorts[sort])}
                    </option>
                  ))}
                </Select>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t.moves.descending}
                  aria-pressed={filters.descending}
                  onClick={() => change({ descending: !filters.descending })}
                >
                  {filters.descending ? (
                    <SortDescendingIcon size={20} weight="bold" aria-hidden />
                  ) : (
                    <SortAscendingIcon size={20} weight="bold" aria-hidden />
                  )}
                </button>
              </div>
            )}
            <div className="seg moves-categories" role="group" aria-label={t.moves.category}>
              <button
                type="button"
                aria-pressed={filters.category === null}
                onClick={() => change({ category: null })}
              >
                {t.moves.allCategories}
              </button>
              {CATEGORIES.map((category) => (
                <button
                  key={category}
                  type="button"
                  aria-pressed={filters.category === category}
                  onClick={() =>
                    change({ category: filters.category === category ? null : category })
                  }
                >
                  <span className={`category-dot ${category}`} aria-hidden />
                  {t.moves.categories[category]}
                </button>
              ))}
            </div>
          </div>
          {list.length === 0 ? (
            <p className="solo">{t.moves.none}</p>
          ) : phone ? (
            <MovesList
              moves={visible}
              byLevel={filters.method === 'level-up'}
              pokemonTypes={details.types}
            />
          ) : (
            <MovesTable
              moves={visible}
              filters={filters}
              pokemonTypes={details.types}
              onSort={sortBy}
            />
          )}
          <div className="moves-more">
            <span aria-live="polite">{t.moves.shown(visible.length, list.length)}</span>
            {visible.length < list.length && (
              <>
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setShown((count) => count + PAGE * 2)}
                >
                  {t.moves.showMore}
                </button>
                <button type="button" className="linkish" onClick={() => setShown(list.length)}>
                  {t.moves.showAll}
                </button>
              </>
            )}
          </div>
        </>
      )}
    </section>
  )
}
