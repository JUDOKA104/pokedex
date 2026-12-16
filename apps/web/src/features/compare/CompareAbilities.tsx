import { type CSSProperties, useEffect, useState } from 'react'
import { loadDetails } from '@/features/pokemon/details'
import type { Ability, PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'

/** The abilities are on the page of each form, not in the index: asked once each, as the pages are. */
export function CompareAbilities({ compared }: { compared: PokemonSummary[] }) {
  const { t, locale } = useI18n()
  const [abilities, setAbilities] = useState<Map<string, Ability[] | 'failed'>>(new Map())

  useEffect(() => {
    let current = true
    for (const entry of compared) {
      const key = `${locale}/${entry.id}`
      loadDetails(entry.id, locale).then(
        (details) => current && setAbilities((known) => new Map(known).set(key, details.abilities)),
        () => current && setAbilities((known) => new Map(known).set(key, 'failed')),
      )
    }
    return () => {
      current = false
    }
  }, [compared, locale])

  return (
    <section className="panel compare-section" aria-labelledby="compare-abilities">
      <div className="panel-head">
        <h2 id="compare-abilities">{t.compare.abilities}</h2>
      </div>
      <div
        className="compare-abilities"
        data-count={compared.length}
        style={{ '--count': compared.length } as CSSProperties}
      >
        {compared.map((entry, index) => {
          const known = abilities.get(`${locale}/${entry.id}`)
          return (
            <div key={entry.id} className={`c${index + 1}`}>
              <h3>
                <span className="compared-dot" aria-hidden />
                {entry.names[locale]}
              </h3>
              {known === undefined ? (
                <p className="compare-muted">{t.common.loading}</p>
              ) : known === 'failed' ? (
                <p className="compare-muted">{t.compare.abilitiesFailed}</p>
              ) : (
                <ul>
                  {known.map((ability) => (
                    <li key={ability.slug} title={ability.description ?? undefined}>
                      {ability.name}
                      {ability.hidden && <span className="badge">{t.compare.hidden}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )
        })}
      </div>
    </section>
  )
}
