import { useEffect } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { useAccount } from '@/features/account/session'
import { useI18n } from '@/shared/i18n/i18n'
import { AdminAccounts } from './AdminAccounts'
import { AdminJournal } from './AdminJournal'
import { AdminOverview } from './AdminOverview'
import { AdminShared } from './AdminShared'
import './admin.css'

const SECTIONS = ['overview', 'accounts', 'shared', 'journal'] as const
type Section = (typeof SECTIONS)[number]

/**
 * The administration, for the accounts with the role (given from the console). Loaded apart from the rest
 * of the app: no other visitor downloads it. The section is in the address, kept on reload.
 */
export function AdminPage() {
  const { t, path } = useI18n()
  const account = useAccount()
  const [params, setParams] = useSearchParams()
  const asked = params.get('section')
  const section: Section = SECTIONS.find((name) => name === asked) ?? 'overview'

  useEffect(() => {
    document.title = `${t.admin.kicker} · Pokédex`
  }, [t])

  if (!account) {
    return <Navigate to={`${path('/login')}?next=${encodeURIComponent(path('/admin'))}`} replace />
  }
  if (!account.admin) {
    return (
      <div className="container admin-page">
        <h1>{t.admin.kicker}</h1>
        <p className="alert" role="alert">
          {t.errors.codes.forbidden}
        </p>
      </div>
    )
  }

  return (
    <div className="container admin-page">
      <header className="admin-head">
        <p className="kicker">{t.admin.kicker}</p>
        <h1>{t.admin.title}</h1>
      </header>
      <nav className="seg admin-sections" aria-label={t.admin.sections}>
        {SECTIONS.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={section === name}
            onClick={() => setParams(name === 'overview' ? {} : { section: name })}
          >
            {t.admin[name]}
          </button>
        ))}
      </nav>
      {section === 'overview' && <AdminOverview />}
      {section === 'accounts' && <AdminAccounts />}
      {section === 'shared' && <AdminShared />}
      {section === 'journal' && <AdminJournal />}
    </div>
  )
}
