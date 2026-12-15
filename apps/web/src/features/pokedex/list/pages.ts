/** Cards per page: whole rows on two to six columns, and short enough to reach the end of a page. */
export const PAGE_SIZE = 60

/** The page asked in the address, kept within the pages there are. */
export function readPage(params: URLSearchParams, count: number): number {
  const page = Number(params.get('page'))
  return Number.isInteger(page) ? Math.min(Math.max(page, 1), Math.max(count, 1)) : 1
}

/**
 * The page numbers to offer: the first, the last, and those around the current one, with a gap (null)
 * where pages are left out. Seven places at most, so the bar keeps one line on a phone.
 */
export function pageNumbers(current: number, count: number): (number | null)[] {
  const range = (from: number, to: number) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index)
  if (count <= 7) {
    return range(1, count)
  }
  if (current <= 4) {
    return [...range(1, 5), null, count]
  }
  if (current >= count - 3) {
    return [1, null, ...range(count - 4, count)]
  }
  return [1, null, current - 1, current, current + 1, null, count]
}
