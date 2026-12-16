import { useEffect } from 'react'
import { useSearchParams } from 'react-router'
import { NotFound } from '@/app/layout/RouteError'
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
 * The administration, for the accounts with the role (given from the console). To anyone else, signed in
 * or not, the address does not exist: the page of an unknown address, as the server and the API answer.
 * Loaded apart from the rest of the app, only when its address is opened; its code holds no data. The
 * section is in the address, kept on reload.
 */
export function AdminPage() {
  const account = useAccount()

  return account?.admin ? <Administration /> : <NotFound />
}

function Administration() {
  const { t } = useI18n()
  const [params, setParams] = useSearchParams()
  const asked = params.get('section')
  const section: Section = SECTIONS.find((name) => name === asked) ?? 'overview'

  useEffect(() => {
    document.title = `${t.admin.kicker} · Pokédex`
  }, [t])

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
