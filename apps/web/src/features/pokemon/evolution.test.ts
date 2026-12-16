import { describe, expect, it } from 'vitest'
import type { Pokedex } from '@/features/pokedex/pokedex'
import type { EvolutionLink, PokemonDetails, PokemonSummary } from '@/shared/api/types'
import { evolutionTree } from './evolution'

const pokemon = (id: number, slug: string): PokemonSummary =>
  ({ id, species: id, slug, names: { fr: slug, en: slug } }) as PokemonSummary

const link = (
  from: number,
  to: number,
  conditions: Record<string, unknown> = {},
): EvolutionLink => ({
  from,
  to,
  trigger: 'level-up',
  minLevel: null,
  item: null,
  heldItem: null,
  knownMove: null,
  conditions,
})

/** A family: its Pokémon (each the default form of its species) and the links between them. */
function family(members: PokemonSummary[], links: EvolutionLink[]) {
  const pokedex = {
    byId: new Map(members.map((entry) => [entry.id, entry])),
    bySlug: new Map(members.map((entry) => [entry.slug, entry])),
  } as unknown as Pokedex
  const details = {
    evolution: {
      species: members
        .filter((entry) => entry.id < 10000)
        .map((entry) => ({ id: entry.id, pokemon: entry.id, battleForms: [] })),
      links,
    },
  } as unknown as PokemonDetails
  return evolutionTree(details, pokedex)
}

const place = (tree: ReturnType<typeof evolutionTree>) =>
  Object.fromEntries(
    tree.steps.map(({ node, stage, row, span }) => [node.entry.slug, [stage, row, span]]),
  )

describe('evolutionTree', () => {
  it('puts each branch on its own row, every Pokémon beside what it evolves into', () => {
    const tree = family(
      [
        pokemon(265, 'wurmple'),
        pokemon(266, 'silcoon'),
        pokemon(267, 'beautifly'),
        pokemon(268, 'cascoon'),
        pokemon(269, 'dustox'),
      ],
      [link(265, 266), link(266, 267), link(265, 268), link(268, 269)],
    )

    expect(tree.stages).toBe(3)
    expect(tree.rows).toBe(2)
    expect(place(tree)).toEqual({
      wurmple: [0, 0, 2],
      silcoon: [1, 0, 1],
      beautifly: [2, 0, 1],
      cascoon: [1, 1, 1],
      dustox: [2, 1, 1],
    })
  })

  it('follows a regional form to the evolution only it has', () => {
    const tree = family(
      [
        pokemon(439, 'mime-jr'),
        pokemon(122, 'mr-mime'),
        pokemon(10168, 'mr-mime-galar'),
        pokemon(866, 'mr-rime'),
      ],
      [
        link(439, 122),
        link(439, 122, { evolved_pokemon_form: 'mr-mime-galar' }),
        link(122, 866, { required_pokemon_form: 'mr-mime-galar' }),
      ],
    )

    expect(place(tree)).toEqual({
      'mime-jr': [0, 0, 2],
      'mr-mime': [1, 0, 1],
      'mr-mime-galar': [1, 1, 1],
      'mr-rime': [2, 1, 1],
    })
  })

  it('keeps a family without a branch on one row', () => {
    const tree = family(
      [pokemon(4, 'charmander'), pokemon(5, 'charmeleon'), pokemon(6, 'charizard')],
      [link(4, 5), link(5, 6)],
    )

    expect(tree.rows).toBe(1)
    expect(tree.steps.map((step) => step.stage)).toEqual([0, 1, 2])
  })
})
