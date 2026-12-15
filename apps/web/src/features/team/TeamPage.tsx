import { SignInIcon, TrashIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { useAccount } from '@/features/account/session'
import { displayStore } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { showToast } from '@/shared/toast/toasts'
import { Dialog } from '@/shared/ui/Dialog'
import { CoveragePanel } from './CoveragePanel'
import { SharePanel } from './SharePanel'
import { ShowdownPanel } from './ShowdownPanel'
import { TeamName } from './TeamName'
import { TeamSlots } from './TeamSlots'
import { TeamTabs } from './TeamTabs'
import { deleteTeam, renameTeam, setMembers, useTeamState } from './teams'
import { useTeam } from './useTeam'
import './team.css'

export function TeamPage() {
  const { t, path } = useI18n()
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
  const [deleting, setDeleting] = useState<{ id: string; name: string } | null>(null)
  const [busy, setBusy] = useState(false)
  const confirmDelete = () => {
    if (!deleting) return
    setBusy(true)
    deleteTeam(deleting.id)
      .then(() => showToast({ message: t.team.deleted(deleting.name) }))
      .catch(fail)
      .finally(() => {
        setBusy(false)
        setDeleting(null)
      })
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
            <button
              type="button"
              className="btn small danger"
              onClick={() => team.id && setDeleting({ id: team.id, name: team.name })}
            >
              <TrashIcon size={18} weight="duotone" aria-hidden />
              {t.team.delete}
            </button>
          )}
          {!account && (
            <Link
              to={`${path('/login')}?next=${encodeURIComponent(path('/team'))}`}
              className="btn small solid"
            >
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
        <div className="team-side">
          {account && team.saved && <SharePanel team={team} />}
          <ShowdownPanel members={members} />
        </div>
      </div>
      <Dialog
        open={deleting !== null}
        title={deleting ? t.team.deleteTitle(deleting.name) : ''}
        onClose={() => setDeleting(null)}
        busy={busy}
        actions={
          <button
            type="button"
            className="btn small destructive"
            disabled={busy}
            onClick={confirmDelete}
          >
            {busy && <span className="spinner" aria-hidden />}
            {t.team.delete}
          </button>
        }
      >
        <p>{t.team.deleteText}</p>
      </Dialog>
    </div>
  )
}
