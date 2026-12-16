import { formatNumber, useI18n } from '@/shared/i18n/i18n'
import type { AdminStats } from '@/shared/api/types'
import { fetchStats, useLoad } from './admin'
import { LoadState } from './LoadState'

const FIGURES: (keyof AdminStats)[] = [
  'accounts',
  'newThisWeek',
  'activeThisWeek',
  'twoFactor',
  'suspended',
  'admins',
  'teams',
  'sharedTeams',
]

export function AdminOverview() {
  const { t, locale } = useI18n()
  const { data, error, loading } = useLoad('stats', fetchStats)

  return (
    <section aria-labelledby="admin-overview-title">
      <h2 id="admin-overview-title" className="sr-only">
        {t.admin.overview}
      </h2>
      <LoadState loading={loading && data === null} error={error} />
      {data && (
        <dl className="admin-stats">
          {FIGURES.map((figure) => (
            <div key={figure} className="panel admin-stat">
              <dt>{t.admin.stats[figure]}</dt>
              <dd>{formatNumber(data[figure], locale, 0)}</dd>
            </div>
          ))}
        </dl>
      )}
    </section>
  )
}
