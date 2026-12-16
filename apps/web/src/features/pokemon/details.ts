import { cachedPath, request } from '@/shared/api/client'
import type { Locale, PokemonDetails } from '@/shared/api/types'

const cache = new Map<string, Promise<PokemonDetails>>()

/** The page of a form, in one language; asked once per visit (the API also caches it). */
export function loadDetails(id: number, locale: Locale): Promise<PokemonDetails> {
  const key = `${locale}/${id}`
  let details = cache.get(key)
  if (!details) {
    details = request<PokemonDetails>(cachedPath(`/api/${locale}/pokemon/${id}`))
    details.catch(() => cache.delete(key))
    cache.set(key, details)
  }

  return details
}

/** Loads a page the visitor will likely open next, so that it shows at once. */
export function prefetchDetails(id: number, locale: Locale): void {
  loadDetails(id, locale).catch(() => undefined)
}
