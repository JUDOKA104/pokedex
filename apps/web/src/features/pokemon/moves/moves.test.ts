import { describe, expect, it } from 'vitest'
import type { LearnedMove } from '@/shared/api/types'
import { filterMoves, firstMethod, type MoveFilters } from './moves'

function move(slug: string, patch: Partial<LearnedMove>): LearnedMove {
  return {
    slug,
    name: slug.replaceAll('-', ' '),
    description: null,
    type: 'normal',
    category: 'physical',
    power: 40,
    accuracy: 100,
    pp: 35,
    priority: 0,
    method: 'level-up',
    level: 1,
    ...patch,
  }
}

const MOVES = [
  move('thunder-shock', { type: 'electric', category: 'special', level: 1 }),
  move('quick-attack', { level: 4, priority: 1 }),
  move('thunderbolt', { type: 'electric', category: 'special', power: 90, level: 26 }),
  move('thunder-wave', {
    type: 'electric',
    category: 'status',
    power: null,
    accuracy: 90,
    level: 8,
  }),
  move('swift', { power: 60, accuracy: null, level: 0 }),
  move('surf', { type: 'water', category: 'special', power: 90, method: 'machine', level: null }),
]

const base: MoveFilters = {
  method: 'level-up',
  query: '',
  type: null,
  category: null,
  sort: 'level',
  descending: false,
}
const run = (filters: Partial<MoveFilters>) =>
  filterMoves(MOVES, { ...base, ...filters }, (slug) => slug).map((learned) => learned.slug)

describe('filterMoves', () => {
  it('lists the moves of one method by level, evolution moves first', () => {
    expect(run({})).toEqual([
      'swift',
      'thunder-shock',
      'quick-attack',
      'thunder-wave',
      'thunderbolt',
    ])
    expect(run({ method: 'machine' })).toEqual(['surf'])
  })

  it('filters by name, type and category', () => {
    expect(run({ query: 'THUNDER' })).toEqual(['thunder-shock', 'thunder-wave', 'thunderbolt'])
    expect(run({ query: 'thunder w' })).toEqual(['thunder-wave'])
    expect(run({ type: 'electric', category: 'special' })).toEqual(['thunder-shock', 'thunderbolt'])
  })

  it('sorts by power, the moves without power last whatever the order', () => {
    expect(run({ sort: 'power', descending: true })).toEqual([
      'thunderbolt',
      'swift',
      'quick-attack',
      'thunder-shock',
      'thunder-wave',
    ])
    expect(run({ sort: 'power' }).at(-1)).toBe('thunder-wave')
  })

  it('starts on the first method the form has', () => {
    expect(firstMethod(MOVES)).toBe('level-up')
    expect(firstMethod(MOVES.filter((learned) => learned.method === 'machine'))).toBe('machine')
  })
})
