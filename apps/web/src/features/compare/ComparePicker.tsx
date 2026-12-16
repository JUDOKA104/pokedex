import { MagnifyingGlassIcon, PlusIcon } from '@phosphor-icons/react'
import { useId, useState } from 'react'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import { matches } from '@/features/pokedex/search'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { dexNumber, fold } from '@/shared/lib/text'

const SHOWN = 6

/** A search to add a Pokémon, forms included ("méga", "alola"): the first matches, by number. */
export function ComparePicker({
  exclude,
  onPick,
}: {
  exclude: PokemonSummary[]
  onPick: (entry: PokemonSummary) => void
}) {
  const { t, locale } = useI18n()
  const pokedex = usePokedex()
  const [query, setQuery] = useState('')
  const id = useId()
  const folded = fold(query.trim())
  const results =
    folded === ''
      ? []
      : pokedex.pokemon
          .filter((entry) => !exclude.includes(entry) && matches(entry, folded))
          .sort(
            (a, b) =>
              a.species - b.species || Number(b.kind === 'default') - Number(a.kind === 'default'),
          )
          .slice(0, SHOWN)

  return (
    <div className="compare-picker">
      <div className="field">
        <label htmlFor={id}>{t.compare.searchLabel}</label>
        <div className="compare-search">
          <MagnifyingGlassIcon size={18} aria-hidden />
          <input
            id={id}
            type="search"
            placeholder={t.compare.searchHint}
            autoComplete="off"
            spellCheck={false}
            maxLength={40}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && results[0]) {
                event.preventDefault()
                onPick(results[0])
                setQuery('')
              }
            }}
          />
        </div>
      </div>
      {folded !== '' && (
        <div className="compare-results" aria-live="polite">
          {results.length === 0 ? (
            <p>{t.compare.noMatch}</p>
          ) : (
            <ul>
              {results.map((entry) => {
                const picture = stillSprite(entry, false)
                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      className="compare-result"
                      aria-label={t.compare.addName(entry.names[locale])}
                      onClick={() => {
                        onPick(entry)
                        setQuery('')
                      }}
                    >
                      {picture ? (
                        <img src={picture} alt="" width={40} height={40} loading="lazy" />
                      ) : (
                        <span />
                      )}
                      <span>
                        <small>N° {dexNumber(entry.species)}</small>
                        {entry.names[locale]}
                      </span>
                      <PlusIcon size={18} weight="bold" aria-hidden />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  )
}
