/*
 * The only way the web app talks to the API: same origin, session cookie, JSON both ways.
 * Errors follow RFC 9457 (application/problem+json): their stable "code" picks the message to show.
 */

export interface Violation {
  field: string
  code: string
  message: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string
  readonly violations: Violation[]
  /** Seconds to wait, after a 429. */
  readonly retryAfter: number | null

  constructor(
    status: number,
    code: string,
    violations: Violation[] = [],
    retryAfter: number | null = null,
  ) {
    super(`The API answered ${status} (${code}).`)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.violations = violations
    this.retryAfter = retryAfter
  }

  /** The code of the first violation of a field, if the input was refused. */
  violation(field: string): string | null {
    return this.violations.find((violation) => violation.field === field)?.code ?? null
  }
}

/*
 * The digest of the API code the production image was built with (docker/prod/Dockerfile). The answers that
 * browsers keep (the Pokédex, the Pokémon pages) change address with it: after an update, a browser never
 * hands the new app an answer of the old API. Unset in development.
 */
const API_VERSION = import.meta.env.VITE_API_VERSION

/** The address of an answer the browser may keep, for this version of the API. */
export function cachedPath(path: string): string {
  return API_VERSION ? `${path}?v=${API_VERSION}` : path
}

type Method = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'

interface RequestOptions {
  method?: Method
  body?: unknown
  signal?: AbortSignal
}

export async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal } = options
  const headers: Record<string, string> = { Accept: 'application/json' }
  // The API refuses a write that is not JSON (protection against cross-site requests).
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  let response: Response
  try {
    response = await fetch(path, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: 'same-origin',
      signal,
    })
  } catch (error) {
    if (signal?.aborted) {
      throw error
    }
    throw new ApiError(0, 'network_error')
  }

  if (response.status === 204) {
    return undefined as T
  }

  const data: unknown = response.headers.get('Content-Type')?.includes('json')
    ? await response.json()
    : null
  if (!response.ok) {
    throw toApiError(response, data)
  }

  return data as T
}

function toApiError(response: Response, data: unknown): ApiError {
  const problem = (typeof data === 'object' && data !== null ? data : {}) as {
    code?: unknown
    violations?: unknown
  }
  const retryAfter = Number(response.headers.get('Retry-After'))

  return new ApiError(
    response.status,
    typeof problem.code === 'string' ? problem.code : 'error',
    Array.isArray(problem.violations) ? (problem.violations as Violation[]) : [],
    Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null,
  )
}
