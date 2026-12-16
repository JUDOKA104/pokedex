import { stillSprite } from '@/features/pokedex/display'
import { damageFactor, formatFactor } from '@/features/pokedex/matchups'
import { usePokedex } from '@/features/pokedex/pokedex'
import { Sprite } from '@/features/pokedex/ui/Sprite'
import { TypeBadge } from '@/features/pokedex/ui/TypeBadge'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { ScrollRegion } from '@/shared/ui/ScrollRegion'

/**
 * The damage each attacking type deals to each compared Pokémon, when it is not the same for all: a heat
 * map, red where it hurts, green where it is shrugged off. Each column is headed by its sprite, narrower
 * than a name, so that four fit on a phone.
 */
export function CompareMatchups({ compared }: { compared: PokemonSummary[] }) {
  const { t, locale } = useI18n()
  const { types, efficacy } = usePokedex()
  const rows = types
    .map((type) => ({
      type: type.slug,
      factors: compared.map((entry) => damageFactor(efficacy, type.slug, entry.types)),
    }))
    .filter(({ factors }) => factors.some((factor) => factor !== 1))

  return (
    <section className="panel compare-section" aria-labelledby="compare-matchups">
      <div className="panel-head">
        <h2 id="compare-matchups">{t.compare.matchups}</h2>
        <p>{t.compare.matchupsNote}</p>
      </div>
      {rows.length === 0 ? (
        <p className="compare-muted">{t.compare.noMatchup}</p>
      ) : (
        <ScrollRegion labelledBy="compare-matchups">
          <table className="compare-table compare-matchups">
            <thead>
              <tr>
                <th scope="col">{t.compare.attacking}</th>
                {compared.map((entry, index) => {
                  const picture = stillSprite(entry, false)
                  return (
                    <th key={entry.id} scope="col" className={`c${index + 1}`}>
                      <span className="matchup-head">
                        {picture && <Sprite src={picture} width={36} height={36} />}
                        <span className="sr-only">{entry.names[locale]}</span>
                      </span>
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody>
              {rows.map(({ type, factors }) => (
                <tr key={type}>
                  <th scope="row">
                    <TypeBadge type={type} />
                  </th>
                  {factors.map((factor, index) => (
                    <td
                      key={compared[index]!.id}
                      className={
                        factor === 0
                          ? 'immune'
                          : factor > 2
                            ? 'weak strong'
                            : factor > 1
                              ? 'weak'
                              : factor < 0.5
                                ? 'resist strong'
                                : factor < 1
                                  ? 'resist'
                                  : 'neutral'
                      }
                    >
                      <span className="matchup-cell">
                        {factor === 1 ? '—' : formatFactor(factor)}
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
      )}
    </section>
  )
}
