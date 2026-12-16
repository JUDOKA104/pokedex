import { stillSprite } from '@/features/pokedex/display'
import { Sprite } from '@/features/pokedex/ui/Sprite'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'

/** The highest base stat of the series: the bars share one scale, so their lengths compare. */
const SCALE = 255

/**
 * Each stat, then one bar per Pokémon in its colour and with its sprite: read down, never scrolled
 * sideways, on a phone as on a wide screen.
 */
export function CompareStats({ compared }: { compared: PokemonSummary[] }) {
  const { t, locale } = useI18n()

  return (
    <section className="panel compare-section" aria-labelledby="compare-stats">
      <div className="panel-head">
        <h2 id="compare-stats">{t.compare.stats}</h2>
        <p>{t.compare.statsNote}</p>
      </div>
      <div className="compare-bars">
        {t.detail.statNames.map((name, stat) => {
          const values = compared.map((entry) => entry.stats[stat]!)
          const best = compared.length > 1 ? Math.max(...values) : null
          return (
            <div key={name} className="compare-stat">
              <h3>{name}</h3>
              <ul>
                {compared.map((entry, index) => {
                  const value = values[index]!
                  const picture = stillSprite(entry, false)
                  return (
                    <li key={entry.id} className={`c${index + 1}${value === best ? ' best' : ''}`}>
                      <span className="stat-sprite">
                        {picture && <Sprite src={picture} width={28} height={28} />}
                      </span>
                      <span className="sr-only">{entry.names[locale]} :</span>
                      <span className="compare-bar" aria-hidden>
                        <span style={{ width: `${Math.min(100, (value / SCALE) * 100)}%` }} />
                      </span>
                      <span className="compare-value">
                        {value}
                        {value === best && <span className="sr-only"> ({t.compare.best})</span>}
                      </span>
                    </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
      </div>
    </section>
  )
}
