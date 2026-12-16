import { XIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { displayStore, stillSprite } from '@/features/pokedex/display'
import { Sprite } from '@/features/pokedex/ui/Sprite'
import { TypeBadges } from '@/features/pokedex/ui/TypeBadges'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { dexNumber, roman } from '@/shared/lib/text'

/** A compared Pokémon, with its own colour: the same in every picture below. */
export function ComparedCard({
  entry,
  index,
  onRemove,
}: {
  entry: PokemonSummary
  index: number
  onRemove: () => void
}) {
  const { t, locale, path } = useI18n()
  const { shiny } = useStore(displayStore)
  const picture = stillSprite(entry, shiny)
  const name = entry.names[locale]

  return (
    <article className={`panel compared-card c${index + 1}`}>
      <button
        type="button"
        className="icon-btn compared-remove"
        aria-label={t.compare.remove(name)}
        title={t.compare.remove(name)}
        onClick={onRemove}
      >
        <XIcon size={18} weight="bold" aria-hidden />
      </button>
      <div className="compared-picture">
        {picture && <Sprite src={picture} width={120} height={120} />}
      </div>
      <p className="compared-number">
        N° {dexNumber(entry.species)} · {t.compare.gen(roman(entry.generation))}
      </p>
      <h2>
        <span className="compared-dot" aria-hidden />
        <Link to={path(`/pokemon/${entry.slug}`)}>{name}</Link>
      </h2>
      <TypeBadges types={entry.types} />
    </article>
  )
}
