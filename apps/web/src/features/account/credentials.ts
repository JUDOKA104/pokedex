/*
 * The checks the form makes before asking the API, with the codes of its violations: a mistake shows
 * at once, under the field, in the words of the app. The API checks again (strength, known leaks).
 */

export const MIN_PASSWORD = 12

export type CredentialErrors = Partial<Record<'email' | 'password', string>>

// Something@domain.tld: enough to catch a typo; the API has the last word.
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function checkCredentials(
  email: string,
  password: string,
  signingUp: boolean,
): CredentialErrors {
  const errors: CredentialErrors = {}
  const emailError = checkEmail(email)
  const passwordError = signingUp ? checkNewPassword(password) : checkFilled(password)
  if (emailError) errors.email = emailError
  if (passwordError) errors.password = passwordError

  return errors
}

export function checkEmail(email: string): string | null {
  const address = email.trim()
  if (address === '') return 'is_blank'
  return EMAIL.test(address) ? null : 'invalid_format'
}

export function checkNewPassword(password: string): string | null {
  if (password === '') return 'is_blank'
  return [...password].length < MIN_PASSWORD ? 'too_short' : null
}

export function checkFilled(value: string): string | null {
  return value === '' ? 'is_blank' : null
}
