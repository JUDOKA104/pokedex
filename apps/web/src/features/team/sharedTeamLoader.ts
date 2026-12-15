import { data, type LoaderFunctionArgs } from 'react-router'
import { ApiError, request } from '@/shared/api/client'
import type { SharedTeam } from '@/shared/api/types'

/** The team behind a share link; null when the link no longer works (private again, or deleted). */
export async function sharedTeamLoader({ params }: LoaderFunctionArgs): Promise<SharedTeam | null> {
  try {
    return await request<SharedTeam>(`/api/shared-teams/${encodeURIComponent(params.token ?? '')}`)
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) {
      return null
    }
    throw data('The shared team did not load', {
      status: error instanceof ApiError ? error.status : 500,
    })
  }
}
