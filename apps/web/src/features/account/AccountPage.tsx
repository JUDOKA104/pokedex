import { useEffect } from 'react'
import { Navigate } from 'react-router'
import { useTeamState } from '@/features/team/teams'
import { formatDate, useI18n } from '@/shared/i18n/i18n'
import { DataPanel } from './DataPanel'
import { DeleteAccount } from './DeleteAccount'
import { EmailForm } from './EmailForm'
import { PasswordForm } from './PasswordForm'
import { useAccount } from './session'
import { SignOutEverywhere } from './SignOutEverywhere'
import { TwoFactorPanel } from './TwoFactorPanel'
import './account.css'

export function AccountPage() {
  const { t, locale, path } = useI18n()
  const account = useAccount()
  const teams = useTeamState().teams.length

  useEffect(() => {
    document.title = `${t.account.kicker} · Pokédex`
  }, [t])

  // Signed out (or the session just ended): sign in, then back here.
  if (!account) {
    return (
      <Navigate to={`${path('/login')}?next=${encodeURIComponent(path('/account'))}`} replace />
    )
  }

  return (
    <div className="container account-page">
      <header className="account-head">
        <span className="account-avatar" aria-hidden>
          {account.email.charAt(0).toUpperCase()}
        </span>
        <div>
          <p className="kicker">{t.account.kicker}</p>
          <h1>{t.account.title}</h1>
          <p className="account-meta">
            <span className="account-email">{account.email}</span>
            <span>{t.account.memberSince(formatDate(account.createdAt, locale))}</span>
            <span>
              {teams} {t.account.teams(teams)}
            </span>
          </p>
        </div>
      </header>
      <div className="account-grid">
        <div className="account-column">
          <EmailForm current={account.email} />
          <PasswordForm email={account.email} />
          <TwoFactorPanel account={account} />
        </div>
        <div className="account-column">
          <SignOutEverywhere />
          <DataPanel />
          <DeleteAccount email={account.email} />
        </div>
      </div>
    </div>
  )
}
