import { useEffect, useRef, useState } from 'react'
import { endSessionOn401 } from '@/features/account/formError'
import { request } from '@/shared/api/client'
import type {
  AdminAccount,
  AdminAction,
  AdminPage,
  AdminSharedTeam,
  AdminStats,
} from '@/shared/api/types'

/*
 * The calls of the administration. The API checks the role on each of them: the page only hides what an
 * account without it could not do anyway.
 */

export function fetchStats(signal: AbortSignal): Promise<AdminStats> {
  return request<AdminStats>('/api/admin/stats', { signal })
}

export function fetchAccounts(
  search: string,
  page: number,
  signal: AbortSignal,
): Promise<AdminPage<AdminAccount>> {
  const query = new URLSearchParams({ page: String(page) })
  if (search !== '') query.set('search', search)

  return request<AdminPage<AdminAccount>>(`/api/admin/accounts?${query}`, { signal })
}

export function fetchSharedTeams(
  page: number,
  signal: AbortSignal,
): Promise<AdminPage<AdminSharedTeam>> {
  return request<AdminPage<AdminSharedTeam>>(`/api/admin/shared-teams?page=${page}`, { signal })
}

export function fetchJournal(page: number, signal: AbortSignal): Promise<AdminPage<AdminAction>> {
  return request<AdminPage<AdminAction>>(`/api/admin/journal?page=${page}`, { signal })
}

export type AccountAction = 'signOut' | 'suspend' | 'reactivate' | 'delete'

export function actOnAccount(id: number, action: AccountAction): Promise<void> {
  switch (action) {
    case 'signOut':
      return request<void>(`/api/admin/accounts/${id}/sign-out`, { method: 'POST' })
    case 'suspend':
      return request<void>(`/api/admin/accounts/${id}/suspension`, { method: 'PUT' })
    case 'reactivate':
      return request<void>(`/api/admin/accounts/${id}/suspension`, { method: 'DELETE' })
    case 'delete':
      return request<void>(`/api/admin/accounts/${id}`, { method: 'DELETE' })
  }
}

export function unshareTeam(id: string): Promise<void> {
  return request<void>(`/api/admin/shared-teams/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export interface Loaded<T> {
  data: T | null
  error: unknown
  loading: boolean
  /** Loads again, after an action changed what the list shows. */
  reload: () => void
}

/**
 * Loads what a section shows, again whenever its key (its search, its page) changes; a request made
 * outdated is cancelled. A 401 means the session ended: the page goes to sign in.
 */
export function useLoad<T>(key: string, load: (signal: AbortSignal) => Promise<T>): Loaded<T> {
  const [version, setVersion] = useState(0)
  const current = `${key}\n${version}`
  // What came back, and for which request: until the answer of this one, the former stays on screen.
  const [result, setResult] = useState<{ for: string; data: T | null; error: unknown }>({
    for: '',
    data: null,
    error: null,
  })
  const latest = useRef(load)

  useEffect(() => {
    latest.current = load
  })

  useEffect(() => {
    const controller = new AbortController()
    latest.current(controller.signal).then(
      (data) => setResult({ for: current, data, error: null }),
      (failure: unknown) => {
        if (controller.signal.aborted) return
        endSessionOn401(failure)
        setResult((former) => ({ for: current, data: former.data, error: failure }))
      },
    )
    return () => controller.abort()
  }, [current])

  return {
    data: result.data,
    error: result.error,
    loading: result.for !== current,
    reload: () => setVersion((value) => value + 1),
  }
}
