import { LightningIcon } from '@phosphor-icons/react'
import type { PokemonDetails } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import type { Messages } from '@/shared/i18n/messages/fr'

type Origin = Messages['detail']['origin']

/** The title and the text of the card, or null for a form that is not a battle form. */
function describe(details: PokemonDetails, base: string, origin: Origin): [string, string] | null {
  if (details.kind === 'gigantamax') {
    return [origin.gigantamax(base), origin.gigantamaxText(base)]
  }
  if (details.kind === 'mega') {
    return [origin.mega(base), details.formMove ? origin.megaMoveText(base) : origin.megaText(base)]
  }
  // Primal Groudon and Kyogre: the only other forms that need an item.
  return details.formItem ? [origin.primal(base), origin.primalText(base)] : null
}

/**
 * Where a battle form comes from: the Mega Stone or the orb to hold, the move to know (Mega Rayquaza),
 * or what Gigantamax changes. Nothing for the default form, nor for a form that is not a battle form.
 */
export function FormOrigin({ details }: { details: PokemonDetails }) {
  const { t } = useI18n()
  const base = details.defaultForm?.name
  if (!base) {
    return null
  }

  const origin = t.detail.origin
  const described = describe(details, base, origin)
  if (!described) {
    return null
  }
  const [title, text] = described

  return (
    <aside className="form-origin" aria-labelledby="form-origin-title">
      <h3 id="form-origin-title">
        <LightningIcon size={18} weight="duotone" aria-hidden />
        {title}
      </h3>
      <p>{text}</p>
      {details.formItem && (
        <p className="form-trigger">
          <span>{origin.item}</span>
          {details.formItem.sprite && (
            <img
              src={details.formItem.sprite}
              alt=""
              width={32}
              height={32}
              data-pixelated="true"
            />
          )}
          <b>{details.formItem.name}</b>
        </p>
      )}
      {details.formMove && (
        <p className="form-trigger">
          <span>{origin.move}</span>
          <b>{details.formMove.name}</b>
        </p>
      )}
    </aside>
  )
}
