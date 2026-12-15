import { useEffect } from 'react'
import { Link, useLoaderData } from 'react-router'
import { displayStore } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary, SharedTeam } from '@/shared/api/types'
import { formatDate, useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { CoveragePanel } from './CoveragePanel'
import { TeamSlots } from './TeamSlots'
import './team.css'

/** A team someone shared: read only, with its weaknesses. */
export function SharedTeamPage() {
  const shared = useLoaderData<SharedTeam | null>()
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const { shiny } = useStore(displayStore)
  const members = (shared?.members ?? [])
    .map((id) => pokedex.byId.get(id))
    .filter((entry): entry is PokemonSummary => entry !== undefined)

  useEffect(() => {
    document.title = `${shared?.name ?? t.team.sharedTitle} · Pokédex`
  }, [shared, t])

  if (!shared) {
    return (
      <div className="container">
        <div className="empty">
          <h1>{t.team.sharedTitle}</h1>
          <p>{t.team.sharedNotFound}</p>
          <Link to={path('/')} className="btn small">
            {t.common.backHome}
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="container team-page">
      <header className="team-head">
        <div>
          <p className="kicker">{t.team.sharedTitle}</p>
          <h1>{shared.name}</h1>
          <p>{t.team.sharedText(formatDate(shared.updatedAt, locale))}</p>
        </div>
      </header>
      <TeamSlots members={members} shiny={shiny} />
      <CoveragePanel members={members} />
    </div>
  )
}
