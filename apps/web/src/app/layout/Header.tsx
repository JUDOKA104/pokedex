import { BookOpenTextIcon, MagnifyingGlassIcon, UsersThreeIcon } from '@phosphor-icons/react'
import { Link, NavLink } from 'react-router'
import { setPaletteOpen } from '@/features/search/palette'
import { activeTeam, useTeamState } from '@/features/team/teams'
import { useI18n } from '@/shared/i18n/i18n'
import { AccountMenu } from './AccountMenu'
import { LanguageSwitch } from './LanguageSwitch'
import { Logo } from './Logo'

export function Header() {
  const { t, path } = useI18n()
  const members = activeTeam(useTeamState()).members.length
  const mac = /Mac|iPhone|iPad/.test(navigator.userAgent)

  return (
    <header className="top">
      <div className="container top-bar">
        <Link to={path('/')} className="brand">
          <Logo />
          <span>Pokédex</span>
        </Link>
        <nav className="nav" aria-label={t.nav.main}>
          <NavLink to={path('/')} end>
            <BookOpenTextIcon size={20} weight="duotone" aria-hidden />
            <span>{t.nav.pokedex}</span>
          </NavLink>
          <NavLink to={path('/team')}>
            <UsersThreeIcon size={20} weight="duotone" aria-hidden />
            <span>{t.nav.team}</span>
            {members > 0 && <span className="count">{members}</span>}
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
