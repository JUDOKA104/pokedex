import { describe, expect, it } from 'vitest'
import { pageNumbers, readPage } from './pages'

describe('page numbers', () => {
  it('lists every page when there are few', () => {
    expect(pageNumbers(1, 1)).toEqual([1])
    expect(pageNumbers(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })

  it('keeps the first, the last and the pages around the current one', () => {
    expect(pageNumbers(1, 18)).toEqual([1, 2, 3, 4, 5, null, 18])
    expect(pageNumbers(9, 18)).toEqual([1, null, 8, 9, 10, null, 18])
    expect(pageNumbers(18, 18)).toEqual([1, null, 14, 15, 16, 17, 18])
  })
})

describe('page in the address', () => {
  it('stays within the pages there are', () => {
    expect(readPage(new URLSearchParams(), 18)).toBe(1)
    expect(readPage(new URLSearchParams('page=4'), 18)).toBe(4)
    expect(readPage(new URLSearchParams('page=99'), 18)).toBe(18)
    expect(readPage(new URLSearchParams('page=-2'), 18)).toBe(1)
    expect(readPage(new URLSearchParams('page=abc'), 18)).toBe(1)
    expect(readPage(new URLSearchParams('page=2'), 0)).toBe(1)
  })
})
