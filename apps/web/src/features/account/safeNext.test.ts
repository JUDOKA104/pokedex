import { describe, expect, it } from 'vitest'
import { safeNext } from './safeNext'

describe('safeNext', () => {
  it('keeps a page of this site', () => {
    expect(safeNext('/team?tab=2#top')).toBe('/team?tab=2#top')
  })

  it('refuses any other site, however it is written', () => {
    for (const next of [
      null,
      '',
      'https://evil.example',
      '//evil.example',
      '/\\evil.example',
      '/.//evil.example',
      '/..//evil.example',
      '/%2e//evil.example',
      'javascript:alert(1)',
    ]) {
      expect(safeNext(next)).toBe('/')
    }
  })
})
