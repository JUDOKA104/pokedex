import type { Efficacy } from '@/shared/api/types'

/** Damage taken from an attacking type, as a factor: 4, 2, 1, 0.5, 0.25 or 0. */
export function damageFactor(efficacy: Efficacy, attacking: string, defending: string[]): number {
  return defending.reduce(
    (factor, type) => factor * ((efficacy[attacking]?.[type] ?? 100) / 100),
    1,
  )
}

/** The attacking types grouped by the damage they deal, without the neutral ones. */
export function matchupGroups(
  efficacy: Efficacy,
  types: string[],
  defending: string[],
): Map<number, string[]> {
  const groups = new Map<number, string[]>()
  for (const type of types) {
    const factor = damageFactor(efficacy, type, defending)
    if (factor !== 1) {
      groups.set(factor, [...(groups.get(factor) ?? []), type])
    }
  }

  return groups
}

export function formatFactor(factor: number): string {
  const labels: Record<string, string> = {
    '4': '×4',
    '2': '×2',
    '0.5': '×½',
    '0.25': '×¼',
    '0': '×0',
  }

  return labels[String(factor)] ?? `×${factor}`
}
