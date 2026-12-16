import { ArrowElbowDownRightIcon, ArrowRightIcon } from '@phosphor-icons/react'
import { type CSSProperties, Fragment } from 'react'
import { Link } from 'react-router'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonDetails, PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { dexNumber } from '@/shared/lib/text'
import { BattleForms } from './BattleForms'
import { describeEvolution } from './describeEvolution'
import { evolutionColumns, type EvolutionNode, evolutionTree } from './evolution'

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
    <section className="panel evolution-panel" aria-labelledby="evolution-title">
      <div className="panel-head">
        <h2 id="evolution-title">{t.detail.evolution}</h2>
      </div>
      {nodes.length < 2 ? (
        <p className="solo">{t.detail.noEvolution}</p>
      ) : fan ? (
        <div className="evolution fan">
          {columns.map((column, index) => (
            <Fragment key={column[0]!.entry.id}>
              {index > 0 && (
                <span className="evolution-arrow" aria-hidden>
                  <ArrowRightIcon size={20} weight="bold" />
                </span>
              )}
              <div className="evolution-column" data-count={column.length}>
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
      ) : (
        <EvolutionTree details={details} current={current} shiny={shiny} />
      )}
      <BattleForms details={details} entry={entry} shiny={shiny} />
    </section>
  )
}

/**
 * The family as a tree: each branch on its row, an arrow from each Pokémon to each of its evolutions.
 * In a narrow panel, a list where each evolution stands under its Pokémon, set in by its stage.
 */
function EvolutionTree({
  details,
  current,
  shiny,
}: {
  details: PokemonDetails
  current: number | undefined
  shiny: boolean
}) {
  const pokedex = usePokedex()
  const { steps, stages } = evolutionTree(details, pokedex)

  return (
    <div
      className="evolution tree"
      data-stages={stages}
      style={{ '--stages': stages } as CSSProperties}
    >
      {steps.map(({ node, stage, row, span }) => (
        <div
          key={node.entry.id}
          className="evolution-step"
          style={{ '--stage': stage, '--row': row, '--span': span } as CSSProperties}
        >
          {stage > 0 && (
            <span className="evolution-arrow" aria-hidden>
              <ArrowRightIcon className="across" size={20} weight="bold" />
              <ArrowElbowDownRightIcon className="down" size={20} weight="bold" />
            </span>
          )}
          <EvolutionCard node={node} current={node.entry.id === current} shiny={shiny} />
        </div>
      ))}
    </div>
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
            {/* A separator goes with the part it comes before: a line never ends with one. */}
            {ways.map((parts, way) =>
              parts.map((part, index) => (
                <span key={`${way}-${index}`} className="condition-part">
                  {way > 0 && index === 0 && <span aria-hidden>/ </span>}
                  {index > 0 && <span aria-hidden>· </span>}
                  {'item' in part ? (
                    <span className="condition-item">
                      {part.item.sprite && (
                        <img src={part.item.sprite} alt="" width={24} height={24} />
                      )}
                      {part.item.name}
                    </span>
                  ) : (
                    part.text
                  )}
                </span>
              )),
            )}
          </span>
        )}
      </span>
    </Link>
  )
}
