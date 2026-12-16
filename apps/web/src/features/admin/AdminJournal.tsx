import { useState } from 'react'
import { formatDateTime, useI18n } from '@/shared/i18n/i18n'
import { fetchJournal, useLoad } from './admin'
import { LoadState } from './LoadState'
import { Pagination } from './Pagination'

/** What the administrators did, the latest first. Written by the API alone, which can only add to it. */
export function AdminJournal() {
  const { t, locale } = useI18n()
  const [page, setPage] = useState(1)
  const { data, error, loading } = useLoad(String(page), (signal) => fetchJournal(page, signal))

  return (
    <section className="admin-section" aria-labelledby="admin-journal-title">
      <h2 id="admin-journal-title" className="sr-only">
        {t.admin.journal}
      </h2>
      <LoadState loading={loading && data === null} error={error} />
      {data && data.items.length === 0 && <p className="admin-empty">{t.admin.journalEmpty}</p>}
      {data && data.items.length > 0 && (
        <ol className="panel admin-journal" aria-busy={loading}>
          {data.items.map((action, index) => (
            <li key={`${action.createdAt}-${index}`}>
              <time dateTime={action.createdAt}>{formatDateTime(action.createdAt, locale)}</time>
              <span>
                <strong>{action.admin}</strong> {t.admin.kinds[action.kind] ?? action.kind}{' '}
                <strong>{action.target}</strong>
                {action.detail !== null && <> : « {action.detail} »</>}
              </span>
            </li>
          ))}
        </ol>
      )}
      {data && (
        <Pagination page={data.page} total={data.total} pageSize={data.pageSize} onPage={setPage} />
      )}
    </section>
  )
}
