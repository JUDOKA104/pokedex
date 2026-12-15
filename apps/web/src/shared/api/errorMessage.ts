import type { Messages } from '@/shared/i18n/messages/fr'
import { ApiError } from './client'

/** What to tell the visitor about a failed request, from the code the API gave. */
export function errorMessage(error: unknown, t: Messages): string {
  return error instanceof ApiError
    ? (t.errors.codes[error.code] ?? t.errors.fallback)
    : t.errors.fallback
}

/** The message under a field the API refused, from the code of the violation. */
export function fieldError(error: unknown, field: string, t: Messages): string | null {
  if (!(error instanceof ApiError)) {
    return null
  }
  const code = error.violation(field)

  return code === null ? null : (t.errors.fields[code] ?? t.errors.fallback)
}
