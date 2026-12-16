import { cachedPath, request } from '@/shared/api/client'
import type { Efficacy, PokedexIndex, PokemonSummary, TypeInfo } from '@/shared/api/types'

/** The index of the Pokédex, with the lookups every screen needs. */
export interface Pokedex {
  types: TypeInfo[]
  typeBySlug: ReadonlyMap<string, TypeInfo>
  efficacy: Efficacy
  pokemon: PokemonSummary[]
  byId: ReadonlyMap<number, PokemonSummary>
  bySlug: ReadonlyMap<string, PokemonSummary>
  /** The default form of each species, by national number. */
  species: PokemonSummary[]
  generations: number[]
}

let pending: Promise<Pokedex> | null = null
let loaded: Pokedex | null = null

/**
 * Loads the index once per visit: about 110 KB compressed, then every search, filter and sort is local.
 */
export function loadPokedex(): Promise<Pokedex> {
  pending ??= request<PokedexIndex>(cachedPath('/api/pokedex')).then(
    (index) => (loaded = buildPokedex(index)),
    (error: unknown) => {
      pending = null
      throw error
    },
  )

  return pending
}

/** The index, which the root route loads before any screen shows. */
export function usePokedex(): Pokedex {
  if (loaded === null) {
    throw new Error('The root route loads the Pokédex before rendering.')
  }

  return loaded
}

export function buildPokedex(index: PokedexIndex): Pokedex {
  const species = index.pokemon
    .filter((entry) => entry.kind === 'default')
    .sort((a, b) => a.species - b.species)

  return {
    types: index.types,
    typeBySlug: new Map(index.types.map((type) => [type.slug, type])),
    efficacy: index.efficacy,
    pokemon: index.pokemon,
    byId: new Map(index.pokemon.map((entry) => [entry.id, entry])),
    bySlug: new Map(index.pokemon.map((entry) => [entry.slug, entry])),
    species,
    generations: [...new Set(species.map((entry) => entry.generation))].sort((a, b) => a - b),
  }
}

/** Replaces the loaded index: for the tests, which render screens without the router. */
export function setPokedexForTests(index: PokedexIndex): Pokedex {
  loaded = buildPokedex(index)
  pending = Promise.resolve(loaded)

  return loaded
}
