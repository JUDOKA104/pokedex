import { stillSprite } from '@/features/pokedex/display'
import type { Pokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { getLocale, getMessages, localePath } from '@/shared/i18n/i18n'
import { createPersistedStore } from '@/shared/lib/store'
import { showToast } from '@/shared/toast/toasts'

export const MAX_COMPARED = 4

/** The Pokémon picked to compare, kept for the next visit: the list the comparator opens with. */
export const compareStore = createPersistedStore<number[]>(
  'pokedex.compare',
  () => [],
  (saved) => (Array.isArray(saved) ? cleanIds(saved) : null),
)

/** Adds a Pokémon to the comparison, or takes it out; false when the comparison is already full. */
export function toggleCompared(id: number): boolean {
  const current = compareStore.get()
  if (current.includes(id)) {
    compareStore.set(current.filter((candidate) => candidate !== id))
    return true
  }
  if (current.length >= MAX_COMPARED) {
    return false
  }
  compareStore.set([...current, id])

  return true
}

/** The button of a card or of a page: adds or removes, and says so; refuses a fifth. */
export function toggleComparison(entry: PokemonSummary): void {
  const t = getMessages().compare
  const name = entry.names[getLocale()]
  const wasIn = compareStore.get().includes(entry.id)
  if (!toggleCompared(entry.id)) {
    showToast({ message: t.full })
    return
  }
  showToast({
    message: wasIn ? t.removed(name) : t.added(name),
    image: stillSprite(entry, false),
    action: wasIn ? undefined : { label: t.see, to: localePath('/compare') },
  })
}

/** "?ids=6,9,3" → the forms known to the Pokédex, at most four, each once. */
export function readCompared(param: string | null, pokedex: Pokedex): PokemonSummary[] {
  return cleanIds((param ?? '').split(','), (id) => pokedex.byId.has(id)).map((id) =>
    pokedex.byId.get(id)!,
  )
}

function cleanIds(values: unknown[], known: (id: number) => boolean = () => true): number[] {
  const ids = values
    .map((value) => Number(value))
    .filter((id) => Number.isInteger(id) && id > 0 && known(id))

  return [...new Set(ids)].slice(0, MAX_COMPARED)
}
