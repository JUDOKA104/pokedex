import { data, type LoaderFunctionArgs } from 'react-router'
import { loadPokedex } from '@/features/pokedex/pokedex'
import type { PokemonDetails, PokemonSummary } from '@/shared/api/types'
import { getLocale } from '@/shared/i18n/i18n'
import { loadDetails } from './details'

export interface PokemonData {
  entry: PokemonSummary
  details: PokemonDetails
}

/** The address holds the slug ("charizard-mega-x"); the index gives its identifier for the API. */
export async function pokemonLoader({ params }: LoaderFunctionArgs): Promise<PokemonData> {
  const pokedex = await loadPokedex()
  const entry = pokedex.bySlug.get(params.slug ?? '')
  if (!entry) {
    throw data('Unknown Pokémon', { status: 404 })
  }

  return { entry, details: await loadDetails(entry.id, getLocale()) }
}
