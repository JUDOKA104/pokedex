import { describe, expect, it } from 'vitest'
import { buildPokedex } from '@/features/pokedex/pokedex'
import type { FormKind, PokemonSummary } from '@/shared/api/types'
import { showdownName, showdownTeam } from './showdown'

let nextId = 1
function entry(
  species: number,
  slug: string,
  en: string,
  kind: FormKind = 'default',
): PokemonSummary {
  return {
    id: nextId++,
    species,
    slug,
    names: { en, fr: en },
    kind,
    types: ['normal'],
    generation: 1,
    tags: [],
    height: 10,
    weight: 10,
    stats: [1, 1, 1, 1, 1, 1],
    sprite: null,
  }
}

const all = [
  entry(6, 'charizard', 'Charizard'),
  entry(6, 'charizard-mega-x', 'Mega Charizard X', 'mega'),
  entry(6, 'charizard-gmax', 'Gigantamax Charizard', 'gigantamax'),
  entry(29, 'nidoran-f', 'Nidoran♀'),
  entry(83, 'farfetchd', 'Farfetch’d'),
  entry(122, 'mr-mime', 'Mr. Mime'),
  entry(122, 'mr-mime-galar', 'Galarian Mr. Mime', 'regional'),
  entry(386, 'deoxys-normal', 'Deoxys'),
  entry(386, 'deoxys-attack', 'Attack Deoxys', 'other'),
  entry(669, 'flabebe', 'Flabébé'),
  entry(678, 'meowstic-male', 'Meowstic'),
  entry(678, 'meowstic-female', 'Female Meowstic', 'other'),
  entry(892, 'urshifu-single-strike', 'Urshifu'),
  entry(892, 'urshifu-rapid-strike-gmax', 'Gigantamax Rapid Strike Urshifu', 'gigantamax'),
  entry(128, 'tauros', 'Tauros'),
  entry(128, 'tauros-paldea-combat-breed', 'Paldean Tauros (Combat Breed)', 'regional'),
]
const pokedex = buildPokedex({ types: [], efficacy: {}, pokemon: all })
const name = (slug: string) => showdownName(pokedex.bySlug.get(slug)!, pokedex)

describe('Showdown names', () => {
  it('names a species as Showdown does, with plain letters', () => {
    expect(name('charizard')).toBe('Charizard')
    expect(name('nidoran-f')).toBe('Nidoran-F')
    expect(name('farfetchd')).toBe("Farfetch'd")
    expect(name('flabebe')).toBe('Flabebe')
    expect(name('deoxys-normal')).toBe('Deoxys')
  })

  it('adds the form to the name of the species', () => {
    expect(name('charizard-mega-x')).toBe('Charizard-Mega-X')
    expect(name('charizard-gmax')).toBe('Charizard-Gmax')
    expect(name('mr-mime-galar')).toBe('Mr. Mime-Galar')
    expect(name('deoxys-attack')).toBe('Deoxys-Attack')
    expect(name('urshifu-rapid-strike-gmax')).toBe('Urshifu-Rapid-Strike-Gmax')
  })

  it('uses the names of Showdown where they differ', () => {
    expect(name('meowstic-female')).toBe('Meowstic-F')
    expect(name('tauros-paldea-combat-breed')).toBe('Tauros-Paldea-Combat')
  })

  it('separates the Pokémon of a team with a blank line', () => {
    const team = ['charizard', 'mr-mime-galar'].map((slug) => pokedex.bySlug.get(slug)!)
    expect(showdownTeam(team, pokedex)).toBe('Charizard\n\nMr. Mime-Galar')
  })
})
