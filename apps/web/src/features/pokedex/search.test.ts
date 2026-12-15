import { describe, expect, it } from 'vitest'
import { INDEX } from '@/test/fixtures'
import { buildPokedex } from './pokedex'
import { readFilters, search, writeFilters, type Filters } from './search'

const pokedex = buildPokedex(INDEX)
const slugs = (filters: Partial<Filters>, withForms = false) =>
  search(
    pokedex,
    { query: '', types: [], generation: null, sort: 'number', ...filters },
    withForms,
    'fr',
  ).map((entry) => entry.slug)

describe('search', () => {
  it('lists the species by number, without the forms', () => {
    expect(slugs({})).toEqual(['bulbasaur', 'charizard', 'pikachu', 'raichu', 'mudkip'])
  })

  it('adds each form after its species when asked', () => {
    expect(slugs({}, true)).toEqual([
      'bulbasaur',
      'charizard',
      'charizard-mega-x',
      'pikachu',
      'raichu',
      'raichu-alola',
      'mudkip',
    ])
  })

  it('finds a name in either language, accents and case aside', () => {
    expect(slugs({ query: 'BULBIZARRE' })).toEqual(['bulbasaur'])
    expect(slugs({ query: 'gobou' })).toEqual(['mudkip'])
    expect(slugs({ query: 'mudkip' })).toEqual(['mudkip'])
  })

  it('finds a number, written with or without its zeros', () => {
    expect(slugs({ query: '25' })).toEqual(['pikachu'])
    expect(slugs({ query: '0006' })).toEqual(['charizard'])
  })

  it('shows a form when the search names the form, not its species', () => {
    expect(slugs({ query: 'mega' })).toEqual(['charizard-mega-x'])
    expect(slugs({ query: 'alola' })).toEqual(['raichu-alola'])
    expect(slugs({ query: 'dracaufeu' })).toEqual(['charizard'])
  })

  it('keeps the Pokémon of every chosen type', () => {
    expect(slugs({ types: ['fire', 'flying'] })).toEqual(['charizard'])
    expect(slugs({ types: ['electric'] }, true)).toEqual(['pikachu', 'raichu', 'raichu-alola'])
  })

  it('sorts by a stat, highest first', () => {
    expect(slugs({ sort: 'speed' })).toEqual([
      'raichu',
      'charizard',
      'pikachu',
      'bulbasaur',
      'mudkip',
    ])
  })
})

describe('filters in the address', () => {
  it('reads back what it wrote', () => {
    const filters: Filters = { query: 'pika', types: ['electric'], generation: 1, sort: 'name' }

    expect(readFilters(writeFilters(filters), pokedex)).toEqual(filters)
  })

  it('ignores what the Pokédex does not know', () => {
    expect(readFilters(new URLSearchParams('types=shadow,fire&gen=42&sort=luck'), pokedex)).toEqual(
      {
        query: '',
        types: ['fire'],
        generation: null,
        sort: 'number',
      },
    )
  })
})
