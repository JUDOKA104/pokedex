import {
  ArrowsLeftRightIcon,
  BookOpenTextIcon,
  ListIcon,
  MagnifyingGlassIcon,
  PawPrintIcon,
  UsersThreeIcon,
  XIcon,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, NavLink } from 'react-router'
import { compareStore } from '@/features/compare/compare'
import { setPaletteOpen } from '@/features/search/palette'
import { activeTeam, useTeamState } from '@/features/team/teams'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { AccountMenu } from './AccountMenu'
import { LanguageSwitch } from './LanguageSwitch'
import { Logo } from './Logo'

/**
 * The header. On a phone the four links leave the bar for a menu under it, opened by the button on the
 * left: the logo, the search, the language and the account keep their place.
 */
export function Header() {
  const { t, path } = useI18n()
  const members = activeTeam(useTeamState()).members.length
  const compared = useStore(compareStore).length
  const mac = /Mac|iPhone|iPad/.test(navigator.userAgent)
  const [open, setOpen] = useState(false)
  const bar = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)

  // Escape, or a press outside the bar, closes the menu.
  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (event instanceof KeyboardEvent) {
        if (event.key !== 'Escape') return
        toggle.current?.focus()
      } else if (event.target !== bar.current && bar.current?.contains(event.target as Node)) {
        // In the bar or the menu: it stays. The bar itself is also the shade under the menu, which closes it.
        return
      }
      setOpen(false)
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  // A link followed closes the menu.
  const follow = (event: MouseEvent<HTMLElement>) => {
    if ((event.target as Element).closest('a')) setOpen(false)
  }

  return (
    <header className="top">
      <div className={`container top-bar${open ? ' menu-open' : ''}`} ref={bar}>
        <button
          ref={toggle}
          type="button"
          className="menu-button"
          aria-expanded={open}
          aria-controls="main-nav"
          aria-label={t.nav.menu}
          onClick={() => setOpen(!open)}
        >
          {open ? (
            <XIcon size={22} weight="bold" aria-hidden />
          ) : (
            <ListIcon size={22} weight="bold" aria-hidden />
          )}
        </button>
        <Link to={path('/')} className="brand">
          <Logo />
          <span>Pokédex</span>
        </Link>
        <nav id="main-nav" className="nav" aria-label={t.nav.main} onClick={follow}>
          <NavLink to={path('/')} end>
            <BookOpenTextIcon size={20} weight="duotone" aria-hidden />
            <span>{t.nav.pokedex}</span>
          </NavLink>
          <NavLink to={path('/team')}>
            <UsersThreeIcon size={20} weight="duotone" aria-hidden />
            <span>{t.nav.team}</span>
            {members > 0 && <span className="count">{members}</span>}
          </NavLink>
          <NavLink to={path('/compare')}>
            <ArrowsLeftRightIcon size={20} weight="duotone" aria-hidden />
            <span>{t.nav.compare}</span>
            {compared > 0 && <span className="count">{compared}</span>}
          </NavLink>
          <NavLink to={path('/encounter')}>
            <PawPrintIcon size={20} weight="duotone" aria-hidden />
            <span>{t.nav.encounter}</span>
          </NavLink>
        </nav>
        <div className="tools">
          <button type="button" className="search-button" onClick={() => setPaletteOpen(true)}>
            <MagnifyingGlassIcon size={18} weight="bold" aria-hidden />
            <span>{t.nav.search}</span>
            <kbd aria-hidden>{mac ? '⌘K' : 'Ctrl K'}</kbd>
          </button>
          <LanguageSwitch />
          <AccountMenu />
        </div>
      </div>
    </header>
  )
}
