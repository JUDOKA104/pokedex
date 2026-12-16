import { describe, expect, it } from 'vitest'
import { drawnAspect, measure, WHOLE } from './silhouette'

/** A picture of 4 × 4 pixels, transparent but for the given ones (with their opacity). */
function picture(drawn: Array<[x: number, y: number, alpha?: number]>): Uint8ClampedArray {
  const pixels = new Uint8ClampedArray(4 * 4 * 4)
  for (const [x, y, alpha = 255] of drawn) pixels[(y * 4 + x) * 4 + 3] = alpha
  return pixels
}

describe('the silhouette of a picture', () => {
  it('is the box of its drawn pixels, as shares of its size', () => {
    expect(
      measure(
        picture([
          [1, 1],
          [2, 3],
        ]),
        4,
        4,
      ),
    ).toEqual({
      top: 0.25,
      bottom: 1,
      left: 0.25,
      right: 0.75,
      ratio: 1,
    })
  })

  it('leaves out shadows and smoothed edges', () => {
    expect(
      measure(
        picture([
          [1, 2],
          [0, 0, 20],
        ]),
        4,
        4,
      ),
    ).toMatchObject({ top: 0.5, left: 0.25 })
  })

  it('is the whole picture when nothing is drawn', () => {
    expect(measure(picture([]), 4, 4)).toEqual(WHOLE)
  })
})

describe('the shape of what is drawn', () => {
  it('is wide for a whale, narrow for a snake standing up', () => {
    expect(drawnAspect({ top: 0.5, bottom: 1, left: 0, right: 1, ratio: 1 })).toBe(2)
    expect(drawnAspect({ top: 0, bottom: 1, left: 0.25, right: 0.75, ratio: 1 })).toBe(0.5)
    // A picture twice as wide as high doubles it.
    expect(drawnAspect({ top: 0, bottom: 1, left: 0, right: 1, ratio: 2 })).toBe(2)
  })
})
