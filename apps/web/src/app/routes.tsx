import { data, redirect, type LoaderFunctionArgs, type RouteObject } from 'react-router'
import { AccountPage } from '@/features/account/AccountPage'
import { AuthPage } from '@/features/account/AuthPage'
import { ComparePage } from '@/features/compare/ComparePage'
import { loadSession } from '@/features/account/session'
import { LegalPage } from '@/features/legal/LegalPage'
import { PokedexPage } from '@/features/pokedex/list/PokedexPage'
import { loadPokedex } from '@/features/pokedex/pokedex'
import { pokemonLoader } from '@/features/pokemon/loader'
import { PokemonPage } from '@/features/pokemon/PokemonPage'
import { SharedTeamPage } from '@/features/team/SharedTeamPage'
import { sharedTeamLoader } from '@/features/team/sharedTeamLoader'
import { TeamPage } from '@/features/team/TeamPage'
import type { Locale } from '@/shared/api/types'
import { localeStore } from '@/shared/i18n/i18n'
import { LOCALES, localize } from '@/shared/i18n/paths'
import { BootScreen } from './layout/BootScreen'
import { Layout } from './layout/Layout'
import { RouteError } from './layout/RouteError'

/** Every screen loads the index and asks who is signed in, once, before the first render. */
async function rootLoader(): Promise<null> {
  await Promise.all([loadPokedex(), loadSession()])
  return null
}

/**
 * An address without its language (an old link, a share link) opens in the visitor's language.
 * Only the path of this site is kept: the redirect cannot lead elsewhere.
 */
function toPreferredLocale({ request }: LoaderFunctionArgs): Response {
  const { pathname, search } = new URL(request.url)
  return redirect(localize(pathname === '/' ? '/' : pathname, localeStore.get()) + search)
}

function pages(locale: Locale): RouteObject[] {
  return [
    { index: true, Component: PokedexPage },
    {
      path: 'pokemon/:slug',
      loader: (args) => pokemonLoader(args, locale),
      Component: PokemonPage,
    },
    { path: 'team', Component: TeamPage },
    { path: 'compare', Component: ComparePage },
    // The games load apart: browsing the Pokédex does not need them.
    {
      path: 'encounter',
      lazy: async () => ({
        Component: (await import('@/features/encounter/EncounterPage')).EncounterPage,
      }),
    },
    {
      path: 'encounter/wild',
      lazy: async () => ({ Component: (await import('@/features/encounter/WildPage')).WildPage }),
    },
    {
      path: 'encounter/duel',
      lazy: async () => ({ Component: (await import('@/features/encounter/DuelPage')).DuelPage }),
    },
    {
      path: 'encounter/meet',
      lazy: async () => ({ Component: (await import('@/features/encounter/MeetPage')).MeetPage }),
    },
    { path: 'team/shared/:token', loader: sharedTeamLoader, Component: SharedTeamPage },
    { path: 'login', element: <AuthPage key="signIn" mode="signIn" /> },
    { path: 'register', element: <AuthPage key="signUp" mode="signUp" /> },
    { path: 'account', Component: AccountPage },
    // Loaded apart, when its address is opened. To anyone but an administrator, an unknown address.
    {
      path: 'admin',
      lazy: async () => ({ Component: (await import('@/features/admin/AdminPage')).AdminPage }),
    },
    { path: 'legal', element: <LegalPage key="notice" page="notice" /> },
    { path: 'privacy', element: <LegalPage key="privacy" page="privacy" /> },
    {
      path: '*',
      loader: () => {
        throw data('Not found', { status: 404 })
      },
    },
  ]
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
      { index: true, loader: toPreferredLocale },
      ...LOCALES.map((locale): RouteObject => ({
        path: locale,
        // The address decides the language: the interface follows it before the page shows.
        loader: () => {
          localeStore.set(locale)
          return null
        },
        ErrorBoundary: RouteError,
        children: pages(locale),
      })),
      { path: '*', loader: toPreferredLocale },
    ],
  },
]
