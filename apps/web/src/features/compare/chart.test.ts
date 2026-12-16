import { describe, expect, it } from 'vitest'
import { heightLines, webPoint, webPolygon, webScale } from './chart'

describe('the web of the base stats', () => {
  it('reaches the next 50 above the highest stat, never less than 100', () => {
    expect(webScale([45, 49, 65])).toBe(100)
    expect(webScale([106, 154, 90])).toBe(200)
    expect(webScale([150])).toBe(150)
  })

  it('draws HP at the top, then each stat clockwise', () => {
    expect(webPoint(0, 100, 100, 120)).toEqual([0, -120])
    expect(webPoint(3, 50, 100, 120)).toEqual([0, 60])
    // A stat above the scale stays on the edge.
    expect(webPoint(0, 300, 100, 120)).toEqual([0, -120])
  })

  it('goes round in the order of the games: HP, Attack, Defense, Speed, Sp. Def., Sp. Atk.', () => {
    const points = webPolygon([100, 0, 0, 0, 0, 100], 100, 10).split(' ')
    expect(points[0]).toBe('0,-10')
    expect(points[3]).toBe('0,10')
  })
})

describe('the height chart', () => {
  it('draws round lines up to the tallest', () => {
    expect(heightLines(1.7)).toEqual([0.5, 1, 1.5, 2])
    expect(heightLines(2)).toEqual([0.5, 1, 1.5, 2])
    expect(heightLines(14.5)).toEqual([5, 10, 15])
  })
})
