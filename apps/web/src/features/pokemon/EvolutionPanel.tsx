import { ArrowRightIcon } from '@phosphor-icons/react'
import { Fragment } from 'react'
import { Link } from 'react-router'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonDetails, PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { dexNumber } from '@/shared/lib/text'
import { BattleForms } from './BattleForms'
import { describeEvolution } from './describeEvolution'
import { evolutionColumns, type EvolutionNode } from './evolution'

interface Props {
  details: PokemonDetails
  entry: PokemonSummary
  shiny: boolean
}

export function EvolutionPanel({ details, entry, shiny }: Props) {
  const { t } = useI18n()
  const pokedex = usePokedex()
  const columns = evolutionColumns(details, pokedex)
  const nodes = columns.flat()
  // A battle form is marked among the battle forms. Another form outside of the family tree marks its species.
  const battle = details.evolution.species.some((species) =>
    species.battleForms.some((form) => form.id === entry.id),
  )
  const current = nodes.some((node) => node.entry.id === entry.id)
    ? entry.id
    : battle
      ? undefined
      : pokedex.species.find((candidate) => candidate.species === entry.species)?.id
  const fan = columns.some((column) => column.length > 3)

  return (
    <section className="panel" aria-labelledby="evolution-title">
      <div className="panel-head">
        <h2 id="evolution-title">{t.detail.evolution}</h2>
      </div>
      {nodes.length < 2 ? (
        <p className="solo">{t.detail.noEvolution}</p>
      ) : (
        <div className={`evolution${fan ? ' fan' : ''}`}>
          {columns.map((column, index) => (
            <Fragment key={column[0]!.entry.id}>
              {index > 0 && (
                <span className="evolution-arrow" aria-hidden>
                  <ArrowRightIcon size={20} weight="bold" />
                </span>
              )}
              <div className="evolution-column">
                {column.map((node) => (
                  <EvolutionCard
                    key={node.entry.id}
                    node={node}
                    current={node.entry.id === current}
                    shiny={shiny}
                  />
                ))}
              </div>
            </Fragment>
          ))}
        </div>
      )}
      <BattleForms details={details} entry={entry} shiny={shiny} />
    </section>
  )
}

function EvolutionCard({
  node,
  current,
  shiny,
}: {
  node: EvolutionNode
  current: boolean
  shiny: boolean
}) {
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const picture = stillSprite(node.entry, shiny)
  // Two ways that read the same (Raichu by Thunder Stone, Alolan Raichu by Thunder Stone in Alola) show once.
  const ways = [
    ...new Map(
      node.from.map((link) => {
        const parts = describeEvolution(link, t, locale, pokedex)
        return [JSON.stringify(parts), parts]
      }),
    ).values(),
  ]

  return (
    <Link
      to={path(`/pokemon/${node.entry.slug}`)}
      className="evolution-card"
      aria-current={current ? 'page' : undefined}
    >
      {picture && <img src={picture} alt="" width={64} height={64} loading="lazy" />}
      <span>
        <small>N° {dexNumber(node.entry.species)}</small>
        <b>{node.entry.names[locale]}</b>
        {ways.length > 0 && (
          <span className="condition">
            {ways.map((parts, way) => (
              <Fragment key={way}>
                {way > 0 && <span aria-hidden> / </span>}
                {parts.map((part, index) => (
                  <Fragment key={index}>
                    {index > 0 && <span aria-hidden>·</span>}
                    {'item' in part ? (
                      <span className="condition-item">
                        {part.item.sprite && (
                          <img src={part.item.sprite} alt="" width={24} height={24} />
                        )}
                        {part.item.name}
                      </span>
                    ) : (
                      <span>{part.text}</span>
                    )}
                  </Fragment>
                ))}
              </Fragment>
            ))}
          </span>
        )}
      </span>
    </Link>
  )
}
