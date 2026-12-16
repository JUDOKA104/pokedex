import type { PokemonSummary } from '@/shared/api/types'
import { createPersistedStore } from '@/shared/lib/store'
import { fold } from '@/shared/lib/text'

/** The names that may be given before the answer shows. */
export const TRIES = 3

/** A random number in [0, 1): Math.random in the app, a fixed series in the tests. */
export type Random = () => number

/** A wild Pokémon to name, among the pool: never the one of the round before, if another is left. */
export function drawWild(
  pool: PokemonSummary[],
  previous: PokemonSummary | null,
  random: Random,
): PokemonSummary | null {
  const candidates = pool.length > 1 ? pool.filter((entry) => entry !== previous) : pool

  return candidates[Math.floor(random() * candidates.length)] ?? null
}

/** A name as it is compared: no accent, no case, no space or sign ("M. Mime" = "mmime"). */
function plain(name: string): string {
  return fold(name).replace(/[^\p{L}\p{N}]/gu, '')
}

export type Guess = 'right' | 'close' | 'wrong' | 'empty'

/**
 * A name typed for this Pokémon: right in either language, "close" one or two letters off (a typo, not
 * a mistake: the visitor is told to check the spelling), wrong otherwise.
 */
export function judge(answer: PokemonSummary, typed: string): Guess {
  const given = plain(typed)
  if (given === '') {
    return 'empty'
  }
  const names = Object.values(answer.names).map(plain)
  if (names.includes(given)) {
    return 'right'
  }
  const tolerance = given.length >= 8 ? 2 : given.length >= 5 ? 1 : 0

  return names.some((name) => distance(name, given) <= tolerance) ? 'close' : 'wrong'
}

/** How many letters to add, remove or change to go from one word to the other (Levenshtein). */
export function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, index) => index)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(
        row[j]! + 1,
        next[j - 1]! + 1,
        row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    row = next
  }

  return row[b.length]!
}

/** The last hint: the first letter, then a dash for each other one ("P _ _ _ _ _ _"). */
export function outline(name: string): string {
  return Array.from(name)
    .map((letter, index) => (index === 0 || !/\p{L}|\p{N}/u.test(letter) ? letter : '_'))
    .join(' ')
}

/** The best series of right answers of this browser, by generation ("all" for every one). */
export const wildRecords = createPersistedStore<Record<string, number>>(
  'pokedex.wild',
  () => ({}),
  (saved) =>
    typeof saved === 'object' && saved !== null && !Array.isArray(saved)
      ? Object.fromEntries(
          Object.entries(saved).filter(
            (entry): entry is [string, number] => Number.isInteger(entry[1]) && entry[1] > 0,
          ),
        )
      : null,
)

export function recordStreak(key: string, streak: number): void {
  wildRecords.set((records) =>
    streak > (records[key] ?? 0) ? { ...records, [key]: streak } : records,
  )
}
