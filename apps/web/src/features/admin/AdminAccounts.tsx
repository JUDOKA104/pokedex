import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useEffect, useState } from 'react'
import type { AdminAccount } from '@/shared/api/types'
import { formatDate, useI18n } from '@/shared/i18n/i18n'
import { actOnAccount, fetchAccounts, useLoad, type AccountAction } from './admin'
import { ConfirmDialog, type Pending } from './ConfirmDialog'
import { LoadState } from './LoadState'
import { Pagination } from './Pagination'

export function AdminAccounts() {
  const { t, locale } = useI18n()
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(1)
  const [pending, setPending] = useState<Pending | null>(null)
  const { data, error, loading, reload } = useLoad(`${search}\n${page}`, (signal) =>
    fetchAccounts(search, page, signal),
  )

  // The list follows the typing, once it pauses: not one request per key.
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(typed.trim())
      setPage(1)
    }, 300)
    return () => clearTimeout(timer)
  }, [typed])

  const ask = (account: AdminAccount, action: AccountAction) => {
    const texts = {
      signOut: [t.admin.signOutTitle, t.admin.signOutText, t.admin.signOut],
      suspend: [t.admin.suspendTitle, t.admin.suspendText, t.admin.suspend],
      reactivate: [t.admin.reactivateTitle, t.admin.reactivateText, t.admin.reactivate],
      delete: [t.admin.deleteTitle, t.admin.deleteText, t.admin.delete],
    } as const
    const [title, text, confirm] = texts[action]
    setPending({
      title: title(account.email),
      text,
      confirm,
      destructive: action === 'delete' || action === 'suspend',
      run: () => actOnAccount(account.id, action),
    })
  }

  return (
    <section className="admin-section" aria-labelledby="admin-accounts-title">
      <h2 id="admin-accounts-title" className="sr-only">
        {t.admin.accounts}
      </h2>
      <div className="field admin-search">
        <label htmlFor="admin-search">{t.admin.search}</label>
        <div className="admin-search-box">
          <MagnifyingGlassIcon size={18} aria-hidden />
          <input
            id="admin-search"
            type="search"
            inputMode="email"
            spellCheck={false}
            autoComplete="off"
            maxLength={180}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
          />
        </div>
      </div>
      <LoadState loading={loading && data === null} error={error} />
      {data && data.items.length === 0 && <p className="admin-empty">{t.admin.noAccounts}</p>}
      {data && data.items.length > 0 && (
        <ul className="admin-list" aria-busy={loading}>
          {data.items.map((account) => (
            <li key={account.id} className="panel admin-row">
              <div className="admin-row-main">
                <p className="admin-row-title">
                  <strong>{account.email}</strong>
                  {account.admin && <span className="badge admin">{t.admin.adminBadge}</span>}
                  {account.twoFactor && (
                    <span className="badge secure">{t.admin.twoFactorBadge}</span>
                  )}
                  {account.suspended && (
                    <span className="badge suspended">{t.admin.suspendedBadge}</span>
                  )}
                </p>
                <p className="admin-row-meta">
                  <span>{t.admin.joined(formatDate(account.createdAt, locale))}</span>
                  <span>
                    {account.lastSignedInAt
                      ? t.admin.lastSeen(formatDate(account.lastSignedInAt, locale))
                      : t.admin.never}
                  </span>
                  <span>{t.admin.teamCount(account.teams)}</span>
                </p>
              </div>
              {!account.admin && (
                <div
                  className="admin-row-actions"
                  role="group"
                  aria-label={t.admin.actionsOf(account.email)}
                >
                  <button
                    type="button"
                    className="btn small"
                    onClick={() => ask(account, 'signOut')}
                  >
                    {t.admin.signOut}
                  </button>
                  {account.suspended ? (
                    <button
                      type="button"
                      className="btn small"
                      onClick={() => ask(account, 'reactivate')}
                    >
                      {t.admin.reactivate}
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn small danger"
                      onClick={() => ask(account, 'suspend')}
                    >
                      {t.admin.suspend}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn small danger"
                    onClick={() => ask(account, 'delete')}
                  >
                    {t.admin.delete}
                  </button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {data && (
        <Pagination page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
      )}
      <ConfirmDialog pending={pending} onClose={() => setPending(null)} onDone={reload} />
    </section>
  )
}
