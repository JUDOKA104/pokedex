import { useSyncExternalStore } from 'react'
import {
  getAccount,
  isSessionKnown,
  sessionExpired,
  subscribeSession,
} from '@/features/account/session'
import { ApiError, request } from '@/shared/api/client'
import type { Team } from '@/shared/api/types'
import { getMessages, localePath } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'

/*
 * The teams of the visitor. Signed out: one team, kept in this browser. Signed in: the teams of the
 * account, saved by the API, one of them active (the one "Add to the team" fills). A new team stays a
 * draft until its first Pokémon: the API keeps no empty team.
 */

export const MAX_MEMBERS = 6

export interface TeamState {
  signedIn: boolean
  /** The team of a visitor without an account. */
  guest: number[]
  teams: Team[]
  /** False until the teams of the account have loaded. */
  ready: boolean
  /** The active team of the account; null for the draft. */
  activeId: string | null
  draft: { name: string | null; members: number[] }
}

export interface ActiveTeam {
  id: string | null
  name: string
  members: number[]
  shareToken: string | null
  /** Saved in the account (not the draft, nor the team of this browser). */
  saved: boolean
}

const GUEST_KEY = 'pokedex.team'
const ACTIVE_KEY = 'pokedex.activeTeam'

let state: TeamState = {
  signedIn: false,
  guest: readIds(GUEST_KEY),
  teams: [],
  ready: false,
  activeId: readString(ACTIVE_KEY),
  draft: { name: null, members: [] },
}
const listeners = new Set<() => void>()

function update(patch: Partial<TeamState>): void {
  state = { ...state, ...patch }
  persist(GUEST_KEY, state.guest)
  persist(ACTIVE_KEY, state.activeId)
  listeners.forEach((listener) => listener())
}

export function useTeamState(): TeamState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => state,
  )
}

export function getTeamState(): TeamState {
  return state
}

/** The team that "Add to the team" fills. */
export function activeTeam(current: TeamState): ActiveTeam {
  if (!current.signedIn) {
    return {
      id: null,
      name: getMessages().team.title,
      members: current.guest,
      shareToken: null,
      saved: false,
    }
  }
  const team = current.teams.find((candidate) => candidate.id === current.activeId)
  if (team) {
    return {
      id: team.id,
      name: team.name,
      members: team.members,
      shareToken: team.shareToken,
      saved: true,
    }
  }

  return {
    id: null,
    name: current.draft.name ?? nextTeamName(current.teams),
    members: current.draft.members,
    shareToken: null,
    saved: false,
  }
}

function nextTeamName(teams: Team[]): string {
  const names = new Set(teams.map((team) => team.name))
  let number = teams.length + 1
  while (names.has(getMessages().team.defaultName(number))) {
    number++
  }

  return getMessages().team.defaultName(number)
}

// Writes run one after the other: each sends the team as it is when its turn comes.
let queue: Promise<unknown> = Promise.resolve()

function enqueue<T>(job: () => Promise<T>): Promise<T> {
  const run = queue.then(job, job)
  queue = run.catch(() => undefined)

  return run.catch(async (error: unknown) => {
    if (error instanceof ApiError && error.status === 401) {
      sessionExpired()
    } else {
      await loadTeams().catch(() => undefined)
    }
    throw error
  })
}

/** Gives the active team these members, in this order, then saves it. */
export function setMembers(members: number[]): Promise<void> {
  // Offline from the start, the visitor may have an account: the team of this browser would go to it
  // once the network is back. The team waits for the network, like every write.
  if (!isSessionKnown()) {
    return Promise.reject(new ApiError(0, 'network_error'))
  }
  if (!state.signedIn) {
    update({ guest: members })
    return Promise.resolve()
  }

  const active = activeTeam(state)
  if (!active.saved) {
    update({ draft: { name: state.draft.name, members } })
    return members.length === 0 ? Promise.resolve() : enqueue(createFromDraft)
  }

  const id = active.id!
  update({ teams: state.teams.map((team) => (team.id === id ? { ...team, members } : team)) })

  return enqueue(async () => {
    const team = state.teams.find((candidate) => candidate.id === id)
    if (!team) {
      return
    }
    if (team.members.length === 0) {
      // No empty team in the account: it becomes the draft again, under the same name.
      await request<void>(`/api/teams/${id}`, { method: 'DELETE' })
      update({
        teams: state.teams.filter((candidate) => candidate.id !== id),
        activeId: state.activeId === id ? null : state.activeId,
        draft: state.activeId === id ? { name: team.name, members: [] } : state.draft,
      })
      return
    }
    const saved = await request<Team>(`/api/teams/${id}`, {
      method: 'PUT',
      body: { name: team.name, members: team.members },
    })
    replaceTeam(saved)
  })
}

async function createFromDraft(): Promise<void> {
  if (state.activeId !== null || state.draft.members.length === 0) {
    // Already created by an earlier turn of the queue: save what changed since.
    const active = activeTeam(state)
    if (active.saved && active.id) {
      const saved = await request<Team>(`/api/teams/${active.id}`, {
        method: 'PUT',
        body: { name: active.name, members: active.members },
      })
      replaceTeam(saved)
    }
    return
  }
  const name = activeTeam(state).name
  const created = await request<Team>('/api/teams', {
    method: 'POST',
    body: { name, members: state.draft.members },
  })
  // Pokémon added while the request was on its way stay: the next turn of the queue saves them.
  update({
    teams: [{ ...created, members: state.draft.members }, ...state.teams],
    activeId: created.id,
    draft: { name: null, members: [] },
  })
}

function replaceTeam(saved: Team): void {
  update({
    teams: state.teams.map((team) =>
      team.id === saved.id
        ? // Keep what changed while the request was on its way: the next turn of the queue sends it.
          { ...saved, members: team.members, name: team.name }
        : team,
    ),
  })
}

export function selectTeam(id: string | null): void {
  update({ activeId: id, draft: id === null ? { name: null, members: [] } : state.draft })
}

export function renameTeam(name: string): Promise<void> {
  const active = activeTeam(state)
  if (!active.saved) {
    update({ draft: { ...state.draft, name } })
    return Promise.resolve()
  }
  const id = active.id!
  update({ teams: state.teams.map((team) => (team.id === id ? { ...team, name } : team)) })

  return enqueue(async () => {
    const team = state.teams.find((candidate) => candidate.id === id)
    if (team) {
      replaceTeam(
        await request<Team>(`/api/teams/${id}`, {
          method: 'PUT',
          body: { name: team.name, members: team.members },
        }),
      )
    }
  })
}

export function deleteTeam(id: string): Promise<void> {
  return enqueue(async () => {
    await request<void>(`/api/teams/${id}`, { method: 'DELETE' })
    const teams = state.teams.filter((team) => team.id !== id)
    update({ teams, activeId: state.activeId === id ? (teams[0]?.id ?? null) : state.activeId })
  })
}

export function shareTeam(id: string, shared: boolean): Promise<string | null> {
  return enqueue(async () => {
    const shareToken = shared
      ? (await request<{ shareToken: string }>(`/api/teams/${id}/share`, { method: 'PUT' }))
          .shareToken
      : (await request<void>(`/api/teams/${id}/share`, { method: 'DELETE' }), null)
    update({ teams: state.teams.map((team) => (team.id === id ? { ...team, shareToken } : team)) })

    return shareToken
  })
}

async function loadTeams(): Promise<void> {
  if (getAccount() === null) {
    return
  }
  const teams = await request<Team[]>('/api/teams')
  const activeId = teams.some((team) => team.id === state.activeId)
    ? state.activeId
    : (teams[0]?.id ?? null)
  update({ teams, ready: true, activeId })
}

/** Signed in with a team in this browser: it becomes a team of the account, the active one. */
async function importGuestTeam(): Promise<void> {
  if (state.guest.length === 0) {
    return
  }
  const created = await request<Team>('/api/teams', {
    method: 'POST',
    body: { name: nextTeamName(state.teams), members: state.guest },
  })
  update({ guest: [], teams: [created, ...state.teams], activeId: created.id })
  showToast({
    message: getMessages().team.imported,
    action: { label: getMessages().team.see, to: localePath('/team') },
  })
}

function syncSession(): void {
  const signedIn = getAccount() !== null
  if (signedIn === state.signedIn) {
    return
  }
  update({ signedIn, teams: [], ready: !signedIn, draft: { name: null, members: [] } })
  if (signedIn) {
    void enqueue(async () => {
      await loadTeams()
      await importGuestTeam()
    }).catch(() => undefined)
  }
}

subscribeSession(syncSession)
syncSession()

function readIds(key: string): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? '[]')
    return Array.isArray(saved)
      ? saved.filter((id): id is number => Number.isInteger(id) && id > 0).slice(0, MAX_MEMBERS)
      : []
  } catch {
    return []
  }
}

function readString(key: string): string | null {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    return typeof saved === 'string' ? saved : null
  } catch {
    return null
  }
}

function persist(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage refused: the team stays for this visit.
  }
}
