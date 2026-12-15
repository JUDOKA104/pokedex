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
  const address = email.trim()
  if (address === '') {
    errors.email = 'is_blank'
  } else if (!EMAIL.test(address)) {
    errors.email = 'invalid_format'
  }
  if (password === '') {
    errors.password = 'is_blank'
  } else if (signingUp && [...password].length < MIN_PASSWORD) {
    errors.password = 'too_short'
  }

  return errors
}
