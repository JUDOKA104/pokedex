import type { LearnedMove, LearnMethod, MoveCategory } from '@/shared/api/types'
import { fold } from '@/shared/lib/text'

export const METHODS: LearnMethod[] = ['level-up', 'machine', 'egg', 'tutor', 'other']

export const MOVE_SORTS = ['level', 'name', 'type', 'category', 'power', 'accuracy', 'pp'] as const

export type MoveSort = (typeof MOVE_SORTS)[number]

export interface MoveFilters {
  method: LearnMethod
  query: string
  type: string | null
  category: MoveCategory | null
  sort: MoveSort
  descending: boolean
}

/** The first method the Pokémon learns moves by: level up for nearly all, but not for every form. */
export function firstMethod(moves: LearnedMove[]): LearnMethod {
  return METHODS.find((method) => moves.some((move) => move.method === method)) ?? 'level-up'
}

const CATEGORY_ORDER: Record<MoveCategory, number> = { physical: 0, special: 1, status: 2 }

/** Missing values (no power, never misses) go last, whatever the direction. */
function compareNullable(a: number | null, b: number | null, descending: boolean): number {
  if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1
  return descending ? b - a : a - b
}

export function filterMoves(
  moves: LearnedMove[],
  filters: MoveFilters,
  typeName: (slug: string) => string,
): LearnedMove[] {
  const query = fold(filters.query.trim())
  const kept = moves.filter(
    (move) =>
      move.method === filters.method &&
      (filters.type === null || move.type === filters.type) &&
      (filters.category === null || move.category === filters.category) &&
      (query === '' ||
        fold(move.name).includes(query) ||
        move.slug.includes(query.replaceAll(' ', '-'))),
  )
  const { sort, descending } = filters
  const direction = descending ? -1 : 1
  const byName = (a: LearnedMove, b: LearnedMove) => a.name.localeCompare(b.name)

  return kept.sort((a, b) => {
    switch (sort) {
      case 'level':
        return compareNullable(a.level, b.level, descending) || byName(a, b)
      case 'name':
        return direction * byName(a, b)
      case 'type':
        return direction * typeName(a.type).localeCompare(typeName(b.type)) || byName(a, b)
      case 'category':
        return direction * (CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]) || byName(a, b)
      default:
        return compareNullable(a[sort], b[sort], descending) || byName(a, b)
    }
  })
}
