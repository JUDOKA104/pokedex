import { damageFactor } from '@/features/pokedex/matchups'
import { total } from '@/features/pokedex/search'
import type { Efficacy, PokemonSummary } from '@/shared/api/types'

/*
 * A forecast, not a battle: who has the edge, member against member, from their types (each attacking
 * with the better of its own), then their base stats and speed. Moves, abilities and items are left out.
 */

/** An immunity counts as one eighth, so that the logarithm stays finite. */
const IMMUNE = 1 / 8

/** The best damage a Pokémon deals with one of its own types. */
export function bestHit(
  efficacy: Efficacy,
  attacker: PokemonSummary,
  defender: PokemonSummary,
): number {
  return Math.max(...attacker.types.map((type) => damageFactor(efficacy, type, defender.types)))
}

/**
 * The edge of one Pokémon over another: positive when it has it. A ×2 hit against a ×½ one is worth 2;
 * twice the base stats, 0.5; the faster one, 0.25.
 */
export function edge(efficacy: Efficacy, mine: PokemonSummary, theirs: PokemonSummary): number {
  const types =
    Math.log2(Math.max(bestHit(efficacy, mine, theirs), IMMUNE)) -
    Math.log2(Math.max(bestHit(efficacy, theirs, mine), IMMUNE))
  const stats = 0.5 * Math.log2(total(mine) / total(theirs))
  const speed = Math.sign(mine.stats[5] - theirs.stats[5]) * 0.25

  return round(types + stats + speed)
}

export interface Forecast {
  /** edges[i][j]: my member i against their member j. */
  edges: number[][]
  /** For each of their members, my member with the best edge over it. */
  answers: { theirs: number; mine: number; edge: number }[]
  /** My chances, from 0 to 1. */
  chance: number
}

/**
 * Each side sends its best answer to each member of the other: the side whose answers are better on
 * average has the edge. The chance follows a logistic curve of the difference.
 */
export function forecast(
  efficacy: Efficacy,
  mine: PokemonSummary[],
  theirs: PokemonSummary[],
): Forecast {
  const edges = mine.map((member) => theirs.map((opponent) => edge(efficacy, member, opponent)))
  const answers = theirs.map((_, j) => {
    const column = edges.map((row) => row[j]!)
    const best = Math.max(...column)
    return { theirs: j, mine: column.indexOf(best), edge: best }
  })
  const myAnswers = average(answers.map((answer) => answer.edge))
  const theirAnswers = average(edges.map((row) => Math.max(...row.map((value) => -value))))
  const difference = myAnswers - theirAnswers

  return { edges, answers, chance: round(1 / (1 + Math.exp(-1.2 * difference)), 2) }
}

function average(values: number[]): number {
  return values.length === 0 ? 0 : values.reduce((sum, value) => sum + value, 0) / values.length
}

function round(value: number, digits = 2): number {
  return Math.round(value * 10 ** digits) / 10 ** digits
}

/** "?team=6,9,3" → at most six known forms, each once: a team read from a link or a QR code. */
export function readTeam(
  param: string | null,
  byId: ReadonlyMap<number, PokemonSummary>,
): PokemonSummary[] {
  const ids = (param ?? '').split(',').map(Number)

  return [...new Set(ids)]
    .filter((id) => Number.isInteger(id) && byId.has(id))
    .slice(0, 6)
    .map((id) => byId.get(id)!)
}

/**
 * The name a trainer gives, cleaned: no control or invisible character, no half of a character, two accents
 * at most on a letter, 24 characters at most (never cut in the middle of one).
 */
export function readTrainer(param: string | null): string {
  const cleaned = (param ?? '')
    .replace(/[\p{Cc}\p{Cf}\p{Cs}]/gu, '')
    .replace(/(\p{M}{2})\p{M}+/gu, '$1')
    .trim()

  return Array.from(cleaned).slice(0, 24).join('').trimEnd()
}
