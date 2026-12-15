import { describe, expect, it } from 'vitest'
import { statRange } from './stats'

describe('statRange', () => {
  it('gives the hit points at level 100, from no effort to all of it', () => {
    expect(statRange('hp', 35)).toEqual([180, 274])
  })

  it('applies the nature to the other stats', () => {
    expect(statRange('speed', 90)).toEqual([166, 306])
  })

  it('keeps Shedinja at one hit point', () => {
    expect(statRange('hp', 1)).toEqual([1, 1])
  })
})
