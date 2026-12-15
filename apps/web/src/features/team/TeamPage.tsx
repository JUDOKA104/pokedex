import { SignInIcon, TrashIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useAccount } from '@/features/account/session'
import { displayStore } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { showToast } from '@/shared/toast/toasts'
import { CoveragePanel } from './CoveragePanel'
import { SharePanel } from './SharePanel'
import { TeamName } from './TeamName'
import { TeamSlots } from './TeamSlots'
import { TeamTabs } from './TeamTabs'
import { deleteTeam, renameTeam, setMembers, useTeamState } from './teams'
import { useTeam } from './useTeam'
import './team.css'

export function TeamPage() {
  const { t } = useI18n()
  const account = useAccount()
  const state = useTeamState()
  const pokedex = usePokedex()
  const { shiny } = useStore(displayStore)
  const { team, remove } = useTeam()
  const members = team.members
    .map((id) => pokedex.byId.get(id))
    .filter((entry): entry is PokemonSummary => entry !== undefined)

  useEffect(() => {
    document.title = `${team.name} · Pokédex`
  }, [team.name])

  const fail = (error: unknown) => showToast({ message: errorMessage(error, t), tone: 'warning' })
  const confirmDelete = () => {
    if (team.id && window.confirm(t.team.deleteConfirm(team.name))) {
      deleteTeam(team.id)
        .then(() => showToast({ message: t.team.deleted(team.name) }))
        .catch(fail)
    }
  }

  return (
    <div className="container team-page">
      <header className="team-head">
        <div>
          {account ? (
            <TeamName
              key={team.id ?? 'draft'}
              name={team.name}
              onRename={(name) => renameTeam(name).catch(fail)}
            />
          ) : (
            <h1>{t.team.title}</h1>
          )}
          <p>{account ? t.team.accountText : t.team.guestText}</p>
        </div>
        <div className="team-actions">
          <span className="team-count">{t.team.count(members.length)}</span>
          {members.length > 0 && (
            <button type="button" className="btn small" onClick={() => setMembers([]).catch(fail)}>
              {t.team.clear}
            </button>
          )}
          {account && team.saved && (
            <button type="button" className="btn small danger" onClick={confirmDelete}>
              <TrashIcon size={18} weight="duotone" aria-hidden />
              {t.team.delete}
            </button>
          )}
          {!account && (
            <Link to="/login?next=/team" className="btn small solid">
              <SignInIcon size={18} weight="bold" aria-hidden />
              {t.team.signInCta}
            </Link>
          )}
        </div>
      </header>
      {account && state.ready && <TeamTabs state={state} />}
      <TeamSlots members={members} shiny={shiny} onRemove={remove} />
      <div className="columns">
        <CoveragePanel members={members} />
        {account && team.saved && <SharePanel team={team} />}
      </div>
    </div>
  )
}
