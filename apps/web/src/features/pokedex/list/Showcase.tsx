import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import { animatedSprite, stillSprite } from '../display'
import { usePokedex } from '../pokedex'
import { Sprite } from '../ui/Sprite'

/** Bulbasaur, Charmander, Squirtle and Pikachu, in motion: the welcome of the Pokédex. */
const STARS = [1, 4, 7, 25]

export function Showcase({ shiny }: { shiny: boolean }) {
  const { byId } = usePokedex()
  const { locale, path } = useI18n()

  return (
    <div className="showcase">
      {STARS.map((id) => byId.get(id))
        .filter((entry) => entry !== undefined)
        .map((entry) => {
          const src = animatedSprite(entry, shiny) ?? stillSprite(entry, shiny)
          return (
            src && (
              <Link
                key={entry.id}
                to={path(`/pokemon/${entry.slug}`)}
                tabIndex={-1}
                title={entry.names[locale]}
              >
                <Sprite src={src} />
              </Link>
            )
          )
        })}
    </div>
  )
}
