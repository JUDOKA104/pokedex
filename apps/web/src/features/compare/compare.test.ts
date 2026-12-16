import { beforeEach, describe, expect, it } from 'vitest'
import { buildPokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { compareStore, readCompared, toggleCompared } from './compare'

const pokemon = (id: number): PokemonSummary => ({
  id,
  species: id,
  slug: `p${id}`,
  names: { fr: `P${id}`, en: `P${id}` },
  kind: 'default',
  types: ['normal'],
  generation: 1,
  tags: [],
  height: 10,
  weight: 100,
  stats: [50, 50, 50, 50, 50, 50],
  sprite: null,
})

describe('the comparison', () => {
  beforeEach(() => compareStore.set([]))

  it('keeps four Pokémon at most, each once', () => {
    for (const id of [1, 2, 3, 4]) expect(toggleCompared(id)).toBe(true)

    expect(toggleCompared(5)).toBe(false)
    expect(toggleCompared(2)).toBe(true)
    expect(compareStore.get()).toEqual([1, 3, 4])
  })

  it('reads the address, dropping what the Pokédex does not know', () => {
    const pokedex = buildPokedex({ types: [], efficacy: {}, pokemon: [1, 2, 3, 4, 5].map(pokemon) })

    expect(readCompared('3,1,3,x,99,-2,5,4,2', pokedex).map((entry) => entry.id)).toEqual([
      3, 1, 5, 4,
    ])
    expect(readCompared(null, pokedex)).toEqual([])
  })
})
