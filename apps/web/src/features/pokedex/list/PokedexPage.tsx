import { useDeferredValue, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { displayStore, toggleDisplay } from '../display'
import { usePokedex } from '../pokedex'
import { readFilters, search, writeFilters, type Filters } from '../search'
import { ListToolbar } from './ListToolbar'
import { PAGE_SIZE, readPage } from './pages'
import { PokemonGrid } from './PokemonGrid'
import { SearchField } from './SearchField'
import { Showcase } from './Showcase'
import { TypeFilter } from './TypeFilter'
import './list.css'

export function PokedexPage() {
  const pokedex = usePokedex()
  const { t, locale, path } = useI18n()
  const navigate = useNavigate()
  const display = useStore(displayStore)
  const [params, setParams] = useSearchParams()
  const filters = useMemo(() => readFilters(params, pokedex), [params, pokedex])
  // The field holds what is typed; the address follows, to keep the search on the way back.
  const [typed, setTyped] = useState(filters.query)
  // Typing stays fluid: the grid follows the search a moment later.
  const query = useDeferredValue(typed)
  const results = useMemo(
    () => search(pokedex, { ...filters, query }, display.forms, locale),
    [display.forms, filters, locale, pokedex, query],
  )

  const page = readPage(params, Math.ceil(results.length / PAGE_SIZE))
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    document.title = 'Pokédex'
  }, [])

  // Another page starts at its first card, under the filters: the back button comes back to the previous one.
  const goToPage = (next: number) => {
    const target = new URLSearchParams(params)
    if (next > 1) target.set('page', String(next))
    else target.delete('page')
    setParams(target, { preventScrollReset: true })
    top.current?.scrollIntoView({ block: 'start' })
  }
  const showAll = (all: boolean) => {
    if (all !== display.all) toggleDisplay('all')
    if (!all) goToPage(1)
  }

  const change = (patch: Partial<Filters>) =>
    setParams(writeFilters({ ...filters, query: typed, ...patch }), {
      replace: true,
      preventScrollReset: true,
    })
  const reset = () => {
    setTyped('')
    setParams(new URLSearchParams(), { replace: true, preventScrollReset: true })
  }
  const type = (value: string) => {
    setTyped(value)
    change({ query: value })
  }

  return (
    <div className="container">
      <section className="hero">
        <div>
          <h1>{t.list.title}</h1>
          <p>{t.list.text(pokedex.species.length, pokedex.pokemon.length)}</p>
          <SearchField
            value={typed}
            onChange={type}
            onSubmit={() => results.length === 1 && navigate(path(`/pokemon/${results[0]!.slug}`))}
          />
        </div>
        <Showcase shiny={display.shiny} />
      </section>
      <div className="results-top" ref={top} />
      <div className="filters">
        <TypeFilter selected={filters.types} onChange={(types) => change({ types })} />
        <ListToolbar
          filters={{ ...filters, query: typed }}
          count={results.length}
          onChange={change}
          onReset={reset}
        />
      </div>
      {results.length > 0 ? (
        <PokemonGrid
          key={`${query}|${filters.types.join()}|${filters.generation}|${filters.sort}|${display.forms}`}
          entries={results}
          shiny={display.shiny}
          animated={display.animated}
          all={display.all}
          page={page}
          onPage={goToPage}
          onShowAll={showAll}
        />
      ) : (
        <div className="empty">
          <h2>{t.list.noneTitle}</h2>
          <p>{t.list.noneText}</p>
          <button type="button" className="btn small" onClick={reset}>
            {t.list.resetFilters}
          </button>
        </div>
      )}
    </div>
  )
}
