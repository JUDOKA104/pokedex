import { usePokedex } from '@/features/pokedex/pokedex'
import { TypeBadge } from '@/features/pokedex/ui/TypeBadge'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { teamCoverage } from './coverage'

/** One row per attacking type: a bar per member, red when it hurts, green when resisted, blue when immune. */
export function CoveragePanel({ members }: { members: PokemonSummary[] }) {
  const { t, locale } = useI18n()
  const pokedex = usePokedex()
  const rows = teamCoverage(
    pokedex.efficacy,
    pokedex.types.map((type) => type.slug),
    members.map((member) => member.types),
  )

  return (
    <section className="panel" aria-labelledby="coverage-title">
      <div className="panel-head">
        <h2 id="coverage-title">{t.team.coverage}</h2>
        <p>{t.team.coverageNote}</p>
      </div>
      {members.length === 0 ? (
        <p className="solo">{t.team.coverageEmpty}</p>
      ) : (
        <>
          <ul className="coverage">
            {rows.map((row) => (
              <li
                key={row.type}
                className={row.weak >= 3 && row.weak > row.resist ? 'alert' : undefined}
              >
                <TypeBadge type={row.type} />
                <span className="bars">
                  {row.factors.map((factor, index) => (
                    <i
                      key={members[index]!.id}
                      className={
                        factor === 0
                          ? 'immune'
                          : factor > 1
                            ? 'weak'
                            : factor < 1
                              ? 'resist'
                              : undefined
                      }
                      title={`${members[index]!.names[locale]} : ×${factor}`}
                    />
                  ))}
                </span>
                <span className="sum">{row.weak > 0 ? t.team.weakCount(row.weak) : '—'}</span>
              </li>
            ))}
          </ul>
          <p className="legend">
            <span>
              <i className="weak" />
              {t.team.weak}
            </span>
            <span>
              <i className="resist" />
              {t.team.resist}
            </span>
            <span>
              <i className="immune" />
              {t.team.immune}
            </span>
          </p>
        </>
      )}
    </section>
  )
}
