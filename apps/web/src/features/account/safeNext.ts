/**
 * Where to go once signed in: only a page of this site. "//evil.example" or "/\evil.example" would
 * lead elsewhere (an open redirect, for phishing): the address must stay on this origin.
 */
export function safeNext(next: string | null): string {
  if (!next?.startsWith('/') || next.includes('\\')) {
    return '/'
  }
  try {
    const target = new URL(next, window.location.origin)
    return target.origin === window.location.origin
      ? target.pathname + target.search + target.hash
      : '/'
  } catch {
    return '/'
  }
}
