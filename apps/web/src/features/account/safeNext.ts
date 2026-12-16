/**
 * Where to go once signed in: only a page of this site. "//evil.example" or "/\evil.example" would
 * lead elsewhere (an open redirect, for phishing): the address must stay on this origin.
 */
export function safeNext(next: string | null, home = '/'): string {
  if (!next?.startsWith('/') || next.includes('\\')) {
    return home
  }
  try {
    const target = new URL(next, window.location.origin)
    // "/.//evil.example" stays on the origin, but its path, "//evil.example", would leave it once followed.
    return target.origin === window.location.origin && !target.pathname.startsWith('//')
      ? target.pathname + target.search + target.hash
      : home
  } catch {
    return home
  }
}
