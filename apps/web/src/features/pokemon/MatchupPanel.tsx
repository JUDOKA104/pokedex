import { formatFactor, matchupGroups } from '@/features/pokedex/matchups'
import { usePokedex } from '@/features/pokedex/pokedex'
import { TypeBadges } from '@/features/pokedex/ui/TypeBadges'
import { useI18n } from '@/shared/i18n/i18n'

const ORDER = [4, 2, 0.5, 0.25, 0]

/** What hurts this Pokémon, and what barely does: from the type table of the API. */
export function MatchupPanel({ types }: { types: string[] }) {
  const { t } = useI18n()
  const pokedex = usePokedex()
  const groups = matchupGroups(
    pokedex.efficacy,
    pokedex.types.map((type) => type.slug),
    types,
  )

  return (
    <section className="panel" aria-labelledby="matchup-title">
      <div className="panel-head">
        <h2 id="matchup-title">{t.detail.matchup}</h2>
        <p>{t.detail.matchupNote}</p>
      </div>
      {groups.size === 0 && <p className="solo">{t.detail.matchupNone}</p>}
      {ORDER.filter((factor) => groups.has(factor)).map((factor) => (
        <div
          key={factor}
          className={`matchup ${factor > 1 ? 'weak' : factor === 0 ? 'immune' : 'resist'}`}
        >
          <div className="factor">
            <b>{formatFactor(factor)}</b>
            <span>{t.detail.groups[String(factor)]}</span>
          </div>
          <TypeBadges types={groups.get(factor)!} />
        </div>
      ))}
    </section>
  )
}
