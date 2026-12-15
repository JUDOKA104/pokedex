import { describe, expect, it } from 'vitest'
import { localeOfPath, localize, switchLocale } from './paths'

describe('language in the address', () => {
  it('reads the language from the first segment only', () => {
    expect(localeOfPath('/en/pokemon/pikachu')).toBe('en')
    expect(localeOfPath('/fr')).toBe('fr')
    expect(localeOfPath('/pokemon/en')).toBeNull()
    expect(localeOfPath('/english')).toBeNull()
    expect(localeOfPath('/')).toBeNull()
  })

  it('puts an address of the app in a language', () => {
    expect(localize('/', 'fr')).toBe('/fr')
    expect(localize('/team', 'en')).toBe('/en/team')
    expect(localize('/pokemon/pikachu?x=1', 'fr')).toBe('/fr/pokemon/pikachu?x=1')
  })

  it('opens the same page in the other language', () => {
    expect(switchLocale('/fr/pokemon/pikachu', 'en')).toBe('/en/pokemon/pikachu')
    expect(switchLocale('/fr', 'en')).toBe('/en')
    expect(switchLocale('/en/', 'fr')).toBe('/fr')
    expect(switchLocale('/team', 'en')).toBe('/en/team')
  })
})
