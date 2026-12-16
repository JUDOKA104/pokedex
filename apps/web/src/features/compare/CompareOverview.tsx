import { EyeIcon, EyeSlashIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { stillSprite } from '@/features/pokedex/display'
import { total } from '@/features/pokedex/search'
import { Sprite } from '@/features/pokedex/ui/Sprite'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { WEB_ORDER, webPoint, webPolygon, webScale } from './chart'

/** The radius of the web, in the units of its picture; its labels stand beyond. */
const RADIUS = 122
const RINGS = [0.25, 0.5, 0.75, 1]

/**
 * The base stats as a web, one coloured shape per Pokémon, beside their totals. A row of the totals
 * shows or hides its Pokémon on the web, and pointing at it brings its shape forward.
 */
export function CompareOverview({ compared }: { compared: PokemonSummary[] }) {
  const { t, locale } = useI18n()
  const [hidden, setHidden] = useState<ReadonlySet<number>>(new Set())
  const [active, setActive] = useState<number | null>(null)
  const shown = compared.filter((entry) => !hidden.has(entry.id))
  const scale = webScale(shown.flatMap((entry) => entry.stats))
  const names = t.detail.statNames
  const ranking = [...compared].sort((a, b) => total(b) - total(a))
  const highest = Math.max(...compared.map(total))
  const summary = shown
    .map((entry) =>
      t.compare.webOf(
        entry.names[locale],
        entry.stats.map((value, index) => `${names[index]} ${value}`).join(', '),
      ),
    )
    .join(' ')

  const toggle = (id: number) =>
    setHidden((current) => {
      const next = new Set(current)
      if (!next.delete(id)) next.add(id)
      return next
    })

  return (
    <section className="panel compare-section compare-overview" aria-labelledby="compare-overview">
      <div className="panel-head">
        <h2 id="compare-overview">{t.compare.overview}</h2>
        <p>{t.compare.overviewNote}</p>
      </div>
      <div className="overview-body">
        <svg
          className="compare-web"
          viewBox="-200 -158 400 316"
          role="img"
          aria-label={t.compare.web(summary)}
        >
          {RINGS.map((ring) => (
            <polygon
              key={ring}
              className="web-ring"
              points={webPolygon(Array(6).fill(scale * ring), scale, RADIUS)}
            />
          ))}
          {WEB_ORDER.map((stat, axis) => {
            const [x, y] = webPoint(axis, scale, scale, RADIUS)
            const [lx, ly] = webPoint(axis, 1, 1, RADIUS + 18)
            return (
              <g key={stat}>
                <line className="web-axis" x1={0} y1={0} x2={x} y2={y} />
                <text
                  className="web-label"
                  x={lx}
                  y={ly}
                  textAnchor={Math.abs(lx) < 1 ? 'middle' : lx > 0 ? 'start' : 'end'}
                  dominantBaseline="middle"
                >
                  {names[stat]}
                </text>
              </g>
            )
          })}
          {/* Each value just inside its ring: the outer one clear of the label of the first axis. */}
          {RINGS.map((ring) => (
            <text key={ring} className="web-tick" x={6} y={-RADIUS * ring + 13}>
              {scale * ring}
            </text>
          ))}
          {compared.map((entry, index) =>
            hidden.has(entry.id) ? null : (
              <g
                key={entry.id}
                className={`web-shape c${index + 1}${active === null ? '' : active === entry.id ? ' active' : ' dim'}`}
              >
                <polygon points={webPolygon(entry.stats, scale, RADIUS)} />
                {WEB_ORDER.map((stat, axis) => {
                  const [x, y] = webPoint(axis, entry.stats[stat]!, scale, RADIUS)
                  return <circle key={stat} cx={x} cy={y} r={3.5} />
                })}
              </g>
            ),
          )}
        </svg>

        <div className="overview-ranking">
          <h3>{t.compare.ranking}</h3>
          {/* A group of toggles, around the list: a list keeps its role, which axe checks. */}
          <div role="group" aria-label={t.compare.toggle}>
            <ol>
              {ranking.map((entry) => {
                const index = compared.indexOf(entry)
                const visible = !hidden.has(entry.id)
                const picture = stillSprite(entry, false)
                return (
                  <li key={entry.id} className={`c${index + 1}`}>
                    <button
                      type="button"
                      className="ranking-row"
                      aria-pressed={visible}
                      onClick={() => toggle(entry.id)}
                      onPointerEnter={() => setActive(entry.id)}
                      onPointerLeave={() => setActive(null)}
                      onFocus={() => setActive(entry.id)}
                      onBlur={() => setActive(null)}
                    >
                      <span className="ranking-sprite">
                        {picture && <Sprite src={picture} width={40} height={40} />}
                      </span>
                      <span className="ranking-name">{entry.names[locale]}</span>
                      <span className="ranking-total">{total(entry)}</span>
                      <span className="ranking-bar" aria-hidden>
                        <span style={{ width: `${(total(entry) / highest) * 100}%` }} />
                      </span>
                      {visible ? (
                        <EyeIcon className="ranking-eye" size={18} weight="bold" aria-hidden />
                      ) : (
                        <EyeSlashIcon className="ranking-eye" size={18} weight="bold" aria-hidden />
                      )}
                    </button>
                  </li>
                )
              })}
            </ol>
          </div>
        </div>
      </div>
    </section>
  )
}
