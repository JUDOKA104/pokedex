import { usePokedex } from '@/features/pokedex/pokedex'
import { activeTeam, useTeamState } from '@/features/team/teams'
import type { PokemonSummary } from '@/shared/api/types'

/** The active team of the visitor, as forms; null while the teams of the account load. */
export function useMyTeam(): PokemonSummary[] | null {
  const state = useTeamState()
  const { byId } = usePokedex()
  if (state.signedIn && !state.ready) {
    return null
  }

  return activeTeam(state)
    .members.map((id) => byId.get(id))
    .filter((entry): entry is PokemonSummary => entry !== undefined)
}
