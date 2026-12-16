import { PlusIcon } from '@phosphor-icons/react'
import { useI18n } from '@/shared/i18n/i18n'
import { activeTeam, selectTeam, type TeamState } from './teams'

/** The teams of the account, and a new one. Only for a signed in visitor: without account, one team. */
export function TeamTabs({ state }: { state: TeamState }) {
  const { t } = useI18n()
  const draft = activeTeam(state).saved ? null : activeTeam(state)

  return (
    <div className="team-tabs" role="group" aria-label={t.team.teams}>
      {state.teams.map((team) => (
        <button
          key={team.id}
          type="button"
          aria-pressed={team.id === state.activeId}
          onClick={() => selectTeam(team.id)}
          title={team.name}
        >
          <span className="team-tab-name">{team.name}</span>
          <span className="count">{team.members.length}</span>
        </button>
      ))}
      {draft ? (
        <button type="button" aria-pressed title={draft.name}>
          <span className="team-tab-name">{draft.name}</span>
          <span className="count">{draft.members.length}</span>
        </button>
      ) : (
        <button type="button" className="new" onClick={() => selectTeam(null)}>
          <PlusIcon size={16} weight="bold" aria-hidden />
          {t.team.newTeam}
        </button>
      )}
    </div>
  )
}
