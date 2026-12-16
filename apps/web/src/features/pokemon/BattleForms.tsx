import { ArrowRightIcon } from '@phosphor-icons/react'
import type { CSSProperties } from 'react'
import { Link } from 'react-router'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import { FormBadge } from '@/features/pokedex/ui/FormBadge'
import type { BattleForm, PokemonDetails, PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { FormOrigin } from './FormOrigin'

interface Props {
  details: PokemonDetails
  entry: PokemonSummary
  shiny: boolean
}

/**
 * The Mega Evolutions, Gigantamax and Primal forms of the family, each after the species that takes it,
 * with what it needs. They are not evolutions: a Pokémon takes them in battle, and goes back after.
 */
export function BattleForms({ details, entry, shiny }: Props) {
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const groups = details.evolution.species.flatMap((species) => {
    const base = pokedex.byId.get(species.pokemon)
    const forms = species.battleForms.flatMap((form) => {
      const found = pokedex.byId.get(form.id)
      return found ? [{ form, entry: found }] : []
    })
    return base && forms.length > 0 ? [{ base, forms }] : []
  })
  if (groups.length === 0) {
    return null
  }

  return (
    <div className="battle-forms">
      <h3>{t.detail.battleFormsNote}</h3>
      {groups.map(({ base, forms }) => (
        <div className="battle-group" key={base.id}>
          <Link to={path(`/pokemon/${base.slug}`)} className="battle-base">
            <BattleSprite entry={base} shiny={shiny} size={40} />
            {base.names[locale]}
          </Link>
          <span className="evolution-arrow" aria-hidden>
            <ArrowRightIcon size={18} weight="bold" />
          </span>
          <ul style={{ '--forms': forms.length } as CSSProperties}>
            {forms.map(({ form, entry: battle }) => (
              <li key={form.id}>
                <BattleCard
                  form={form}
                  entry={battle}
                  current={battle.id === entry.id}
                  shiny={shiny}
                />
              </li>
            ))}
          </ul>
        </div>
      ))}
      <FormOrigin details={details} />
    </div>
  )
}

function BattleSprite({
  entry,
  shiny,
  size,
}: {
  entry: PokemonSummary
  shiny: boolean
  size: number
}) {
  const picture = stillSprite(entry, shiny)
  return picture ? <img src={picture} alt="" width={size} height={size} loading="lazy" /> : null
}

function BattleCard({
  form,
  entry,
  current,
  shiny,
}: {
  form: BattleForm
  entry: PokemonSummary
  current: boolean
  shiny: boolean
}) {
  const { t, locale, path } = useI18n()

  return (
    <Link
      to={path(`/pokemon/${entry.slug}`)}
      className="evolution-card"
      aria-current={current ? 'page' : undefined}
    >
      <BattleSprite entry={entry} shiny={shiny} size={64} />
      <span>
        <b>{entry.names[locale]}</b>
        <FormBadge kind={entry.kind} />
        <span className="condition">
          {form.item ? (
            <span className="condition-item">
              {form.item.sprite && (
                <img src={form.item.sprite} alt="" width={24} height={24} loading="lazy" />
              )}
              {form.item.name}
            </span>
          ) : form.move ? (
            <>
              <span>{t.detail.origin.move}</span>
              <span>{form.move.name}</span>
            </>
          ) : (
            <span>{t.detail.gigantamaxFactor}</span>
          )}
        </span>
      </span>
    </Link>
  )
}
