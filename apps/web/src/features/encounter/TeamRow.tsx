import { stillSprite } from '@/features/pokedex/display'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'

/** A team in one line, or in even rows when it is narrow (three and three): its sprites, each named. */
export function TeamRow({ members, label }: { members: PokemonSummary[]; label: string }) {
  const { locale } = useI18n()

  return (
    <div className="team-row-frame">
      <ul className="team-row" data-count={members.length} aria-label={label}>
        {members.map((entry) => {
          const picture = stillSprite(entry, false)
          return (
            <li key={entry.id}>
              {picture ? (
                <img src={picture} alt="" width={64} height={64} loading="lazy" />
              ) : (
                <span className="team-row-blank" />
              )}
              <span>{entry.names[locale]}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
