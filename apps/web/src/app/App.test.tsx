import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { localeStore } from '@/shared/i18n/i18n'
import { INDEX } from '@/test/fixtures'
import { App } from './App'

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

describe('App', () => {
  beforeEach(() => {
    localeStore.set('fr')
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        disconnect() {}
      },
    )
    vi.stubGlobal(
      'fetch',
      vi.fn((path: string) =>
        Promise.resolve(
          path === '/api/pokedex'
            ? json(INDEX)
            : path === '/api/auth/session'
              ? json({ account: null })
              : json({ code: 'not_found' }, 404),
        ),
      ),
    )
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    localStorage.clear()
    window.history.replaceState(null, '', '/')
  })

  it('shows the Pokédex once the index has loaded', async () => {
    render(<App />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Le Pokédex national, en mouvement' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /N° 0001 Bulbizarre/ })).toHaveAttribute(
      'href',
      '/fr/pokemon/bulbasaur',
    )
    expect(window.location.pathname).toBe('/fr')
    expect(screen.getByText('5', { selector: 'strong' })).toBeInTheDocument()
  })

  it('speaks the language of the address', async () => {
    window.history.replaceState(null, '', '/en')
    render(<App />)

    expect(
      await screen.findByRole('heading', { level: 1, name: 'The National Pokédex, in motion' }),
    ).toBeInTheDocument()
    await waitFor(() => expect(document.documentElement.lang).toBe('en'))
    expect(screen.getByRole('link', { name: /N° 0001 Bulbasaur/ })).toHaveAttribute(
      'href',
      '/en/pokemon/bulbasaur',
    )
  })

  it('adds a Pokémon to the team from the right click menu', async () => {
    const user = userEvent.setup()
    render(<App />)
    const card = await screen.findByRole('link', { name: /N° 0025 Pikachu/ })

    await user.pointer({ keys: '[MouseRight]', target: card })
    const menu = screen.getByRole('menu', { name: 'Actions pour Pikachu' })
    await user.click(within(menu).getByRole('menuitem', { name: 'Ajouter à l’équipe' }))

    expect(screen.getByRole('status')).toHaveTextContent('Pikachu rejoint l’équipe')
    expect(
      within(screen.getByRole('navigation', { name: 'Navigation principale' })).getByText('1'),
    ).toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem('pokedex.team') ?? '[]')).toEqual([25])
  })
})
