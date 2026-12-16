import type { CSSProperties } from 'react'
import { stillSprite } from '@/features/pokedex/display'
import { Sprite } from '@/features/pokedex/ui/Sprite'
import type { PokemonSummary } from '@/shared/api/types'
import { formatNumber, useI18n } from '@/shared/i18n/i18n'
import { heightLines } from './chart'
import { drawnAspect, type Silhouette, useSilhouettes } from './silhouette'

/**
 * Height and weight. The heights to scale, the Pokémon standing side by side on a floor with lines in
 * metres, each sized by what its sprite draws, not by its frame; the weights as bars. PokéAPI gives every Gigantamax form 1,000 kg, a placeholder: the games
 * show no weight, and a height of at least so much.
 */
export function CompareProfile({ compared }: { compared: PokemonSummary[] }) {
  const { t, locale } = useI18n()
  const metres = (entry: PokemonSummary) => entry.height / 10
  const height = (entry: PokemonSummary) =>
    entry.kind === 'gigantamax'
      ? t.detail.heightAtLeast(formatNumber(metres(entry), locale))
      : `${formatNumber(metres(entry), locale)} m`
  const weighed = compared.filter((entry) => entry.kind !== 'gigantamax')
  const heaviest = Math.max(1, ...weighed.map((entry) => entry.weight))
  const lines = heightLines(Math.max(...compared.map(metres)))
  const top = lines.at(-1)!
  const silhouettes = useSilhouettes(compared.map((entry) => stillSprite(entry, false)))
  // The scale shrinks until the widest Pokémon fits its column: a whale beside a snake overlaps nothing.
  const widest = Math.max(
    1,
    ...compared.map((entry, index) => {
      const silhouette = silhouettes[index]
      return silhouette ? (metres(entry) / top) * drawnAspect(silhouette) : 0
    }),
  )

  return (
    <section className="panel compare-section" aria-labelledby="compare-profile">
      <div className="panel-head">
        <h2 id="compare-profile">{t.compare.size}</h2>
        <p>{t.compare.sizeNote}</p>
      </div>
      <figure
        className="height-chart"
        data-count={compared.length}
        style={{ '--count': compared.length, '--fit': 1 / widest } as CSSProperties}
        role="img"
        aria-label={t.compare.heightChart(
          compared.map((entry) => `${entry.names[locale]} ${height(entry)}`).join(', '),
        )}
      >
        {lines.map((line) => (
          <span
            key={line}
            className={line === top ? 'height-line height-top' : 'height-line'}
            style={{ bottom: `${(line / top) * 100}%` }}
            data-label={t.compare.meters(formatNumber(line, locale))}
          />
        ))}
        {compared.map((entry, index) => (
          <HeightFigure
            key={entry.id}
            entry={entry}
            className={`c${index + 1}`}
            share={metres(entry) / top}
            silhouette={silhouettes[index] ?? null}
          />
        ))}
      </figure>
      <ul className="profile-list" style={{ '--count': compared.length } as CSSProperties}>
        {compared.map((entry, index) => (
          <li key={entry.id} className={`c${index + 1}`}>
            <span className="profile-name">
              <span className="compared-dot" aria-hidden />
              <span className="profile-label">{entry.names[locale]}</span>
            </span>
            <span className="profile-height">{height(entry)}</span>
            <span className="profile-weight">
              {entry.kind === 'gigantamax'
                ? t.detail.unknownWeight
                : `${formatNumber(entry.weight / 10, locale)} kg`}
            </span>
            {entry.kind !== 'gigantamax' && (
              <span className="compare-bar" aria-hidden>
                <span style={{ width: `${(entry.weight / heaviest) * 100}%` }} />
              </span>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * A Pokémon on the floor of the chart: the drawn part of its sprite is as tall as its share of the top
 * line, its feet on the floor and its middle in the middle of its column. Hidden while it is measured.
 */
function HeightFigure({
  entry,
  className,
  share,
  silhouette,
}: {
  entry: PokemonSummary
  className: string
  share: number
  silhouette: Silhouette | null
}) {
  const picture = stillSprite(entry, false)
  const style =
    silhouette &&
    ({
      '--share': share,
      '--drawn': Math.max(0.05, silhouette.bottom - silhouette.top),
      '--below': 1 - silhouette.bottom,
      '--middle': (silhouette.left + silhouette.right) / 2,
      '--aspect': silhouette.ratio,
    } as CSSProperties)

  return (
    <span
      className={`height-figure ${className}`}
      style={style ?? ({ '--share': share } as CSSProperties)}
    >
      {picture && silhouette && <Sprite src={picture} width={160} height={160} />}
    </span>
  )
}
