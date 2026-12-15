import { damageFactor } from '@/features/pokedex/matchups'
import type { Efficacy } from '@/shared/api/types'

export interface CoverageRow {
  type: string
  /** One factor per member, in the order of the team. */
  factors: number[]
  weak: number
  resist: number
}

/** For each attacking type, what it does to every member: a type that hurts three of them is a problem. */
export function teamCoverage(
  efficacy: Efficacy,
  types: string[],
  members: string[][],
): CoverageRow[] {
  return types.map((type) => {
    const factors = members.map((defending) => damageFactor(efficacy, type, defending))
    return {
      type,
      factors,
      weak: factors.filter((factor) => factor > 1).length,
      resist: factors.filter((factor) => factor < 1).length,
    }
  })
}
