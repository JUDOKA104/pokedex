import { describe, expect, it } from 'vitest'
import type { Efficacy, PokemonSummary } from '@/shared/api/types'
import { edge, forecast, readTeam, readTrainer } from './duel'
import { drawWild, judge, outline, recordStreak, wildRecords } from './wild'

const pokemon = (
  id: number,
  types: string[],
  stats = [80, 80, 80, 80, 80, 80],
): PokemonSummary => ({
  id,
  species: id,
  slug: `p${id}`,
  names: { fr: `P${id}`, en: `P${id}` },
  kind: 'default',
  types,
  generation: 1,
  tags: [],
  height: 10,
  weight: 100,
  stats: stats as unknown as PokemonSummary['stats'],
  sprite: null,
})

/** Water beats fire, fire burns grass, grass drinks water; ghost and normal ignore each other. */
const efficacy: Efficacy = {
  water: { fire: 200, grass: 50, water: 50 },
  fire: { grass: 200, water: 50, fire: 50 },
  grass: { water: 200, fire: 50, grass: 50 },
  normal: { ghost: 0 },
  ghost: { normal: 0 },
}

describe('a wild Pokémon', () => {
  const pool = [1, 2, 3, 4, 5, 6].map((id) => pokemon(id, ['normal']))
  const mime = { ...pokemon(122, ['psychic']), names: { fr: 'M. Mime', en: 'Mr. Mime' } }
  const ditto = { ...pokemon(132, ['normal']), names: { fr: 'Métamorph', en: 'Ditto' } }

  it('is never the one of the round before', () => {
    for (const value of [0, 0.3, 0.6, 0.99]) {
      expect(drawWild(pool, pool[0]!, () => value)).not.toBe(pool[0])
    }
    expect(drawWild([pool[0]!], pool[0]!, Math.random)).toBe(pool[0])
    expect(drawWild([], null, Math.random)).toBeNull()
  })

  it('takes its name in either language, without accents, case or signs', () => {
    expect(judge(ditto, 'metamorph')).toBe('right')
    expect(judge(ditto, '  DITTO ')).toBe('right')
    expect(judge(mime, 'mr mime')).toBe('right')
    expect(judge(mime, 'm.mime')).toBe('right')
  })

  it('tells a typo from a wrong name', () => {
    expect(judge(ditto, 'metamorf')).toBe('close')
    expect(judge(ditto, 'métamorfe')).toBe('close')
    expect(judge(ditto, 'dito')).toBe('wrong')
    expect(judge(ditto, 'pikachu')).toBe('wrong')
    expect(judge(ditto, ' . ')).toBe('empty')
  })

  it('outlines a name from its first letter', () => {
    expect(outline('M. Mime')).toBe('M .   _ _ _ _')
    expect(outline('Pikachu')).toBe('P _ _ _ _ _ _')
  })

  it('keeps the best series only', () => {
    wildRecords.set({})
    recordStreak('all', 3)
    recordStreak('all', 2)
    recordStreak('1', 1)

    expect(wildRecords.get()).toEqual({ all: 3, '1': 1 })
  })
})

describe('a team duel', () => {
  const squirtle = pokemon(7, ['water'])
  const charmander = pokemon(4, ['fire'])
  const bulbasaur = pokemon(1, ['grass'])

  it('gives the edge to the better type, then to the stronger and faster one', () => {
    expect(edge(efficacy, squirtle, charmander)).toBe(2)
    expect(edge(efficacy, charmander, squirtle)).toBe(-2)
    expect(
      edge(
        efficacy,
        pokemon(10, ['normal'], [160, 160, 160, 160, 160, 160]),
        pokemon(11, ['normal']),
      ),
    ).toBe(0.75)
    expect(edge(efficacy, pokemon(12, ['normal']), pokemon(13, ['ghost']))).toBe(0)
  })

  it('finds an answer to each opponent and the chances of each side', () => {
    const result = forecast(efficacy, [squirtle, bulbasaur], [charmander])

    expect(result.answers).toEqual([{ theirs: 0, mine: 0, edge: 2 }])
    expect(result.chance).toBeGreaterThan(0.5)
    expect(forecast(efficacy, [squirtle], [squirtle]).chance).toBe(0.5)
  })

  it('reads a team and a name from an address', () => {
    const byId = new Map([squirtle, charmander, bulbasaur].map((entry) => [entry.id, entry]))

    expect(readTeam('7,4,7,999,x,1', byId)).toEqual([squirtle, charmander, bulbasaur])
    expect(readTeam(null, byId)).toEqual([])
    // An invisible right-to-left override, written as its escape: never as the character itself.
    const override = String.fromCharCode(0x202e)
    expect(readTrainer(`  Sacha${override}\u0000 du Bourg-Palette, champion  `)).toBe(
      'Sacha du Bourg-Palette,',
    )
    expect(readTrainer('🐉'.repeat(30))).toBe('🐉'.repeat(24))
    expect(readTrainer(`Z\u0301\u0302\u0303\u0304a${String.fromCharCode(0xd800)}`)).toBe(
      'Z\u0301\u0302a',
    )
  })
})
