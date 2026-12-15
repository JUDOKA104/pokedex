import type { PokemonDetails, StatKey } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { STAT_KEYS as KEYS, statRange } from './stats'

export function StatsPanel({ details }: { details: PokemonDetails }) {
  const { t } = useI18n()
  const total = KEYS.reduce((sum, key) => sum + details.stats[key], 0)
  const base = details.defaultForm
  // A Mega Evolution or a Primal Reversion changes the stats of its Pokémon: by how much, stat by stat.
  const compared = base && (details.formItem || details.formMove) ? base : null
  const delta = (key: StatKey) => (compared ? details.stats[key] - compared.stats[key] : 0)
  const totalDelta = KEYS.reduce((sum, key) => sum + delta(key), 0)
  const effort = KEYS.map(
    (key, index) => [details.effort[key], t.detail.statNames[index]] as const,
  ).filter(([value]) => value > 0)

  return (
    <section className="panel" aria-labelledby="stats-title">
      <div className="panel-head">
        <h2 id="stats-title">{t.detail.stats}</h2>
        <p>{compared ? t.detail.statsCompared(compared.name) : t.detail.statsNote}</p>
      </div>
      <dl className={compared ? 'stats compared' : 'stats'}>
        {KEYS.map((key, index) => {
          const value = details.stats[key]
          const [low, high] = statRange(key, value)
          return (
            <div className="stat" key={key}>
              <dt>{t.detail.statNames[index]}</dt>
              <dd className="value">{value}</dd>
              {compared && <Delta value={delta(key)} />}
              <dd className="track" aria-hidden>
                <span style={{ width: `${Math.min(100, (value / 200) * 100)}%` }} />
              </dd>
              <dd className="range">
                {low}–{high}
              </dd>
            </div>
          )
        })}
        <div className="stat total">
          <dt>{t.detail.total}</dt>
          <dd className="value">{total}</dd>
          {compared && <Delta value={totalDelta} />}
        </div>
      </dl>
      {details.kind === 'gigantamax' && base && (
        <p className="stats-same">
          {t.detail.statsSame(base.name, ...dynamaxHp(details.stats.hp))}
        </p>
      )}
      {effort.length > 0 && (
        <p className="effort">
          {t.detail.effort}
          {effort.map(([value, name]) => (
            <span key={name} className="badge">
              +{value} {name}
            </span>
          ))}
        </p>
      )}
    </section>
  )
}

/** The HP at level 100 while Dynamaxed: ×1.5 at Dynamax Level 0, ×2 at Level 10. */
function dynamaxHp(base: number): [number, number] {
  const [low, high] = statRange('hp', base)
  return [Math.floor(low * 1.5), high * 2]
}

function Delta({ value }: { value: number }) {
  return (
    <dd className={`delta${value > 0 ? ' up' : value < 0 ? ' down' : ''}`}>
      {value > 0 ? `+${value}` : value === 0 ? '=' : `−${-value}`}
    </dd>
  )
}
