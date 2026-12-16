import {
  GaugeIcon,
  SignInIcon,
  SignOutIcon,
  UserCircleIcon,
  UsersThreeIcon,
} from '@phosphor-icons/react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { signOut, useAccount } from '@/features/account/session'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'

/** Signed out: a link to sign in, back to this page afterwards. Signed in: the account and its actions. */
export function AccountMenu() {
  const { t, path } = useI18n()
  const account = useAccount()
  const location = useLocation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const menu = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: Event) => {
      if (
        event instanceof KeyboardEvent
          ? event.key === 'Escape'
          : !menu.current?.contains(event.target as Node)
      ) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', close)
    document.addEventListener('keydown', close)
    return () => {
      document.removeEventListener('pointerdown', close)
      document.removeEventListener('keydown', close)
    }
  }, [open])

  if (!account) {
    const here = location.pathname + location.search
    const onAuthPage = [path('/login'), path('/register')].includes(location.pathname)
    return (
      <Link
        to={onAuthPage ? path('/login') : `${path('/login')}?next=${encodeURIComponent(here)}`}
        className="btn small sign-in"
      >
        <SignInIcon size={20} weight="bold" aria-hidden />
        <span>{t.nav.signIn}</span>
      </Link>
    )
  }

  const leave = () => {
    setOpen(false)
    signOut()
      .then(() => {
        showToast({ message: t.auth.signedOut })
        navigate(path('/'))
      })
      .catch((error: unknown) => showToast({ message: errorMessage(error, t), tone: 'warning' }))
  }

  return (
    <div className="account" ref={menu}>
      <button
        type="button"
        className="avatar"
        aria-expanded={open}
        aria-controls="account-menu"
        aria-label={t.nav.account}
        title={t.auth.signedInAs(account.email)}
        onClick={() => setOpen(!open)}
      >
        {account.email.charAt(0).toUpperCase()}
      </button>
      {open && (
        <div className="account-menu" id="account-menu">
          <p>
            {t.auth.signedIn}
            <span>{account.email}</span>
          </p>
          <Link to={path('/account')} onClick={() => setOpen(false)}>
            <UserCircleIcon size={18} weight="duotone" aria-hidden />
            {t.nav.account}
          </Link>
          <Link to={path('/team')} onClick={() => setOpen(false)}>
            <UsersThreeIcon size={18} weight="duotone" aria-hidden />
            {t.nav.myTeams}
          </Link>
          {account.admin && (
            <Link to={path('/admin')} onClick={() => setOpen(false)}>
              <GaugeIcon size={18} weight="duotone" aria-hidden />
              {t.nav.admin}
            </Link>
          )}
          <button type="button" onClick={leave}>
            <SignOutIcon size={18} weight="duotone" aria-hidden />
            {t.nav.signOut}
          </button>
        </div>
      )}
    </div>
  )
}
