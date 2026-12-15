import { ApiError } from '@/shared/api/client'
import { fieldError } from '@/shared/api/errorMessage'
import type { Messages } from '@/shared/i18n/messages/fr'
import { sessionExpired } from './session'

/*
 * How the account forms read a refusal of the API: a wrong password or a refused field shows under
 * its field, anything else above the form. A 401 means the session ended: the page goes to sign in.
 */

export function isWrongPassword(error: unknown): boolean {
  return error instanceof ApiError && error.code === 'wrong_password'
}

/** The message under the field that holds the password the API checked. */
export function passwordFieldError(error: unknown, field: string, t: Messages): string | null {
  return isWrongPassword(error) ? t.errors.codes.wrong_password! : fieldError(error, field, t)
}

/** A refusal no field explains: shown above the form. */
export function isFormError(error: unknown, fields: string[]): boolean {
  if (error === null || isWrongPassword(error)) return false
  return !(error instanceof ApiError && fields.some((field) => error.violation(field) !== null))
}

export function endSessionOn401(error: unknown): void {
  if (error instanceof ApiError && error.status === 401) sessionExpired()
}

/** Moves the focus to the first refused field, so that a screen reader reads its message. */
export function focusFirstInvalid(form: HTMLFormElement | null): void {
  requestAnimationFrame(() =>
    form?.querySelector<HTMLInputElement>('[aria-invalid="true"]')?.focus(),
  )
}
