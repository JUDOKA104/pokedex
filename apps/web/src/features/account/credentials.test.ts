import { describe, expect, it } from 'vitest'
import { checkCredentials } from './credentials'

describe('checkCredentials', () => {
  it('asks for both fields', () => {
    expect(checkCredentials(' ', '', false)).toEqual({ email: 'is_blank', password: 'is_blank' })
  })

  it('refuses an address without domain', () => {
    expect(checkCredentials('ash@kanto', 'secret', false)).toEqual({ email: 'invalid_format' })
  })

  it('asks for twelve characters only when signing up', () => {
    expect(checkCredentials('ash@kanto.test', 'pikachu', true)).toEqual({ password: 'too_short' })
    expect(checkCredentials('ash@kanto.test', 'pikachu', false)).toEqual({})
  })
})
