import { data, type LoaderFunctionArgs } from 'react-router'
import { loadPokedex } from '@/features/pokedex/pokedex'
import type { Locale, PokemonDetails, PokemonSummary } from '@/shared/api/types'
import { loadDetails } from './details'

export interface PokemonData {
  entry: PokemonSummary
  details: PokemonDetails
}

/**
 * The address holds the slug ("charizard-mega-x"); the index gives its identifier for the API.
 * The language comes from the route, not from the store, which another loader may not have set yet.
 */
export async function pokemonLoader(
  { params }: LoaderFunctionArgs,
  locale: Locale,
): Promise<PokemonData> {
  const pokedex = await loadPokedex()
  const entry = pokedex.bySlug.get(params.slug ?? '')
  if (!entry) {
    throw data('Unknown Pokémon', { status: 404 })
  }

  return { entry, details: await loadDetails(entry.id, locale) }
}
