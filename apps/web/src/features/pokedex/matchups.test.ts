import { describe, expect, it } from 'vitest'
import { teamCoverage } from '@/features/team/coverage'
import { INDEX } from '@/test/fixtures'
import { damageFactor, formatFactor, matchupGroups } from './matchups'

const types = INDEX.types.map((type) => type.slug)

describe('matchups', () => {
  it('multiplies the factors of both types', () => {
    expect(damageFactor(INDEX.efficacy, 'rock', ['fire', 'flying'])).toBe(4)
    expect(damageFactor(INDEX.efficacy, 'ground', ['fire', 'flying'])).toBe(0)
    expect(damageFactor(INDEX.efficacy, 'normal', ['fire', 'flying'])).toBe(1)
  })

  it('groups the attacking types by damage, without the neutral ones', () => {
    const groups = matchupGroups(INDEX.efficacy, types, ['fire', 'flying'])

    expect(groups.get(4)).toEqual(['rock'])
    expect(groups.get(2)).toEqual(['water', 'electric'])
    expect(groups.get(0)).toEqual(['ground'])
    expect(groups.has(1)).toBe(false)
  })

  it('writes the factors as the games do', () => {
    expect([4, 2, 0.5, 0.25, 0].map(formatFactor)).toEqual(['×4', '×2', '×½', '×¼', '×0'])
  })

  it('counts the members a type hurts in a team', () => {
    const water = teamCoverage(
      INDEX.efficacy,
      ['water'],
      [['fire', 'flying'], ['grass'], ['electric']],
    )[0]

    expect(water).toEqual({ type: 'water', factors: [2, 0.5, 1], weak: 1, resist: 1 })
  })
})
