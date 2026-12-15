import type { PokemonSummary } from '@/shared/api/types'
import { createPersistedStore } from '@/shared/lib/store'

export interface Display {
  shiny: boolean
  animated: boolean
  forms: boolean
  /** Every result on one long page, rather than page by page. */
  all: boolean
}

/** How the visitor likes to see the Pokémon, the same on every screen and kept for the next visit. */
export const displayStore = createPersistedStore<Display>(
  'pokedex.display',
  () => ({ shiny: false, animated: false, forms: false, all: false }),
  (saved) => {
    const value = saved as Partial<Display> | null
    return typeof value === 'object' && value !== null
      ? {
          shiny: value.shiny === true,
          animated: value.animated === true,
          forms: value.forms === true,
          all: value.all === true,
        }
      : null
  },
)

export function toggleDisplay(key: keyof Display): void {
  displayStore.set((display) => ({ ...display, [key]: !display[key] }))
}

/** The still picture of a form: its official artwork (or HOME render), Shiny if asked and available. */
export function stillSprite(entry: PokemonSummary, shiny: boolean): string | null {
  return (shiny && entry.spriteShiny) || entry.sprite
}

/** The animated sprite of a form, or null when it has none. */
export function animatedSprite(entry: PokemonSummary, shiny: boolean): string | null {
  return (shiny && entry.animatedShiny) || entry.animated || null
}
