import { data, type RouteObject } from 'react-router'
import { AuthPage } from '@/features/account/AuthPage'
import { loadSession } from '@/features/account/session'
import { PokedexPage } from '@/features/pokedex/list/PokedexPage'
import { loadPokedex } from '@/features/pokedex/pokedex'
import { pokemonLoader } from '@/features/pokemon/loader'
import { PokemonPage } from '@/features/pokemon/PokemonPage'
import { SharedTeamPage } from '@/features/team/SharedTeamPage'
import { sharedTeamLoader } from '@/features/team/sharedTeamLoader'
import { TeamPage } from '@/features/team/TeamPage'
import { BootScreen } from './layout/BootScreen'
import { Layout } from './layout/Layout'
import { RouteError } from './layout/RouteError'

/** Every screen loads the index and asks who is signed in, once, before the first render. */
async function rootLoader(): Promise<null> {
  await Promise.all([loadPokedex(), loadSession()])
  return null
}

export const routes: RouteObject[] = [
  {
    id: 'root',
    loader: rootLoader,
    shouldRevalidate: () => false,
    HydrateFallback: BootScreen,
    Component: Layout,
    ErrorBoundary: RouteError,
    children: [
      {
        ErrorBoundary: RouteError,
        children: [
          { index: true, Component: PokedexPage },
          { path: 'pokemon/:slug', loader: pokemonLoader, Component: PokemonPage },
          { path: 'team', Component: TeamPage },
          { path: 'team/shared/:token', loader: sharedTeamLoader, Component: SharedTeamPage },
          { path: 'login', element: <AuthPage key="signIn" mode="signIn" /> },
          { path: 'register', element: <AuthPage key="signUp" mode="signUp" /> },
          {
            path: '*',
            loader: () => {
              throw data('Not found', { status: 404 })
            },
          },
        ],
      },
    ],
  },
]
