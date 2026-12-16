import { useCallback, useMemo } from 'react'
import { isSessionKnown } from '@/features/account/session'
import { displayStore, stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { getMessages, useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import {
  activeTeam,
  getTeamState,
  MAX_MEMBERS,
  setMembers,
  useTeamState,
  type ActiveTeam,
} from './teams'

export interface TeamActions {
  team: ActiveTeam
  has: (id: number) => boolean
  toggle: (entry: PokemonSummary) => void
  remove: (entry: PokemonSummary) => void
}

/**
 * The active team, and what any screen can do with it. A team holds one form per species: adding
 * Mega Charizard X to a team with Charizard swaps them.
 */
export function useTeam(): TeamActions {
  const state = useTeamState()
  const pokedex = usePokedex()
  const { t, locale, path } = useI18n()
  const team = useMemo(() => activeTeam(state), [state])

  const save = useCallback(
    (members: number[]) => {
      setMembers(members).catch(() => showToast({ message: t.team.saveFailed, tone: 'warning' }))
    },
    [t],
  )

  const remove = useCallback(
    (entry: PokemonSummary) => {
      if (waitsForNetwork()) return
      const members = activeTeam(getTeamState()).members
      save(members.filter((id) => id !== entry.id))
      showToast({ message: t.team.removed(entry.names[locale]), image: picture(entry) })
    },
    [locale, save, t],
  )

  const toggle = useCallback(
    (entry: PokemonSummary) => {
      if (waitsForNetwork()) return
      const members = activeTeam(getTeamState()).members
      const name = entry.names[locale]
      if (members.includes(entry.id)) {
        remove(entry)
        return
      }
      const sameSpecies = members.find((id) => pokedex.byId.get(id)?.species === entry.species)
      if (sameSpecies !== undefined) {
        const previous = pokedex.byId.get(sameSpecies)!
        save(members.map((id) => (id === sameSpecies ? entry.id : id)))
        showToast({
          message: t.team.replaced(name, previous.names[locale]),
          image: picture(entry),
          action: { label: t.team.see, to: path('/team') },
        })
        return
      }
      if (members.length >= MAX_MEMBERS) {
        showToast({
          message: t.team.full,
          tone: 'warning',
          action: { label: t.team.see, to: path('/team') },
        })
        return
      }
      save([...members, entry.id])
      showToast({
        message: t.team.added(name),
        image: picture(entry),
        action: { label: t.team.see, to: path('/team') },
      })
    },
    [locale, path, pokedex, remove, save, t],
  )

  const has = useCallback((id: number) => team.members.includes(id), [team])

  return { team, has, toggle, remove }
}

function picture(entry: PokemonSummary): string | null {
  return stillSprite(entry, displayStore.get().shiny)
}

/** Offline from the start of the visit, the team waits for the network: the visitor is told so. */
function waitsForNetwork(): boolean {
  if (isSessionKnown()) {
    return false
  }
  showToast({ message: getMessages().offline.teamWaits, tone: 'warning' })
  return true
}
