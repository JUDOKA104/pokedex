import type { StatKey } from '@/shared/api/types'

export const STAT_KEYS: StatKey[] = [
  'hp',
  'attack',
  'defense',
  'specialAttack',
  'specialDefense',
  'speed',
]

/** The range of a stat at level 100: no effort and a hindering nature, to all effort and a helping one. */
export function statRange(key: StatKey, base: number): [number, number] {
  if (key === 'hp') {
    // Shedinja, and only it, has 1 HP whatever its level.
    return base === 1 ? [1, 1] : [2 * base + 110, 2 * base + 204]
  }

  return [Math.floor((2 * base + 5) * 0.9), Math.floor((2 * base + 99) * 1.1)]
}
