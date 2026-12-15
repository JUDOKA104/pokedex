import type { PokemonDetails, Picture } from '@/shared/api/types'
import { createPersistedStore } from '@/shared/lib/store'

export const VIEWS = ['artwork', 'home', 'animated', 'pixel'] as const

export type View = (typeof VIEWS)[number]

/** The render chosen on the stage stays from one Pokémon to the next, and for the next visit. */
export const stageStore = createPersistedStore<{ view: View; back: boolean }>(
  'pokedex.stage',
  () => ({ view: 'artwork', back: false }),
  (saved) => {
    const value = saved as { view?: unknown; back?: unknown } | null
    return VIEWS.includes(value?.view as View)
      ? { view: value!.view as View, back: value!.back === true }
      : null
  },
)

/** The picture of a render, Shiny if asked and available, from the back if asked and available. */
export function stagePicture(
  details: PokemonDetails,
  view: View,
  shiny: boolean,
  back: boolean,
): Picture | null {
  const sprites = details.sprites
  switch (view) {
    case 'artwork':
      return (shiny && sprites.artworkShiny) || sprites.artwork || null
    case 'home':
      return (shiny && sprites.homeShiny) || sprites.home || null
    case 'animated':
      return back
        ? (shiny && sprites.animatedBackShiny) || sprites.animatedBack || null
        : (shiny && sprites.animatedShiny) || sprites.animated || null
    case 'pixel':
      return sprites.pixel ?? null
  }
}

export function availableViews(details: PokemonDetails): View[] {
  return VIEWS.filter((view) => stagePicture(details, view, false, false) !== null)
}
