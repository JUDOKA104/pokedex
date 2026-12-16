/*
 * The geometry of the comparator's pictures: the web of the base stats and the height chart. Pure
 * functions, so that a test checks the figures the eye reads.
 */

/** The stats round the web, as the games draw them: HP at the top, then clockwise. */
export const WEB_ORDER = [0, 1, 2, 5, 4, 3] as const

/** The edge of the web: the highest stat shown, rounded up to the next 50, never under 100. */
export function webScale(values: number[]): number {
  return Math.max(100, Math.ceil(Math.max(0, ...values) / 50) * 50)
}

/** The point of one stat on its axis: axis 0 points up, the others follow clockwise. */
export function webPoint(
  axis: number,
  value: number,
  scale: number,
  radius: number,
): [number, number] {
  const angle = -Math.PI / 2 + (axis * 2 * Math.PI) / WEB_ORDER.length
  const length = (Math.min(value, scale) / scale) * radius

  return [round(Math.cos(angle) * length), round(Math.sin(angle) * length)]
}

/** "x,y x,y …": the polygon of six stats, in the order of the web. */
export function webPolygon(stats: readonly number[], scale: number, radius: number): string {
  return WEB_ORDER.map((stat, axis) =>
    webPoint(axis, stats[stat] ?? 0, scale, radius).join(','),
  ).join(' ')
}

/** The lines of a height chart: a round step in metres, so that the tallest stands under the top line. */
export function heightLines(tallest: number): number[] {
  const step = [0.5, 1, 2, 5, 10, 20, 50, 100].find((candidate) => tallest / candidate <= 4) ?? 200
  const lines: number[] = []
  for (let line = step; line < tallest + step; line += step) lines.push(line)

  return lines
}

function round(value: number): number {
  return Math.round(value * 100) / 100 || 0
}
