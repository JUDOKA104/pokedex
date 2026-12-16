import { useEffect } from 'react'
import { Outlet, ScrollRestoration, useNavigation, useRevalidator } from 'react-router'
import { CommandPalette } from '@/features/search/CommandPalette'
import { usePaletteShortcut } from '@/features/search/palette'
import { useI18n } from '@/shared/i18n/i18n'
import { OfflineBanner } from '@/shared/offline/OfflineBanner'
import { Toaster } from '@/shared/toast/Toaster'
import { Footer } from './Footer'
import { Header } from './Header'
import './layout.css'

export function Layout() {
  const { t, locale } = useI18n()
  const navigation = useNavigation()
  const revalidator = useRevalidator()
  const busy = navigation.state !== 'idle' || revalidator.state === 'loading'
  usePaletteShortcut()

  useEffect(() => {
    document.documentElement.lang = locale
  }, [locale])

  return (
    <>
      <a href="#content" className="skip">
        {t.common.skip}
      </a>
      {busy && <div className="loading-bar" role="progressbar" aria-label={t.common.loading} />}
      <Header />
      <OfflineBanner />
      <main id="content" tabIndex={-1}>
        <Outlet />
      </main>
      <Footer />
      <Toaster />
      <CommandPalette />
      {/* Every first load has the key "default": the path tells one page from another. */}
      <ScrollRestoration
        getKey={(location) => (location.key === 'default' ? location.pathname : location.key)}
      />
    </>
  )
}
