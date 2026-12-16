import { ArrowSquareOutIcon, LinkBreakIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import { formatDate, useI18n } from '@/shared/i18n/i18n'
import { fetchSharedTeams, unshareTeam, useLoad } from './admin'
import { ConfirmDialog, type Pending } from './ConfirmDialog'
import { LoadState } from './LoadState'
import { Pagination } from './Pagination'

/** The teams anyone with the link can see: their name and members are what a moderator checks. */
export function AdminShared() {
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const [page, setPage] = useState(1)
  const [pending, setPending] = useState<Pending | null>(null)
  const { data, error, loading, reload } = useLoad(String(page), (signal) =>
    fetchSharedTeams(page, signal),
  )

  return (
    <section className="admin-section" aria-labelledby="admin-shared-title">
      <h2 id="admin-shared-title" className="sr-only">
        {t.admin.shared}
      </h2>
      <LoadState loading={loading && data === null} error={error} />
      {data && data.items.length === 0 && <p className="admin-empty">{t.admin.sharedEmpty}</p>}
      {data && data.items.length > 0 && (
        <ul className="admin-list" aria-busy={loading}>
          {data.items.map((team) => (
            <li key={team.id} className="panel admin-row">
              <div className="admin-row-main">
                <p className="admin-row-title">
                  <strong>{team.name}</strong>
                  {team.ownerSuspended && <span className="badge suspended">{t.admin.hidden}</span>}
                </p>
                <p className="admin-row-meta">
                  <span>{t.admin.owner(team.owner)}</span>
                  <span>{t.admin.members(team.members.length)}</span>
                  <span>{t.admin.updatedAt(formatDate(team.updatedAt, locale))}</span>
                </p>
                <ul className="admin-members">
                  {team.members.map((id, index) => {
                    const entry = pokedex.byId.get(id)
                    const picture = entry ? stillSprite(entry, false) : null
                    return (
                      <li key={`${id}-${index}`} title={entry?.names[locale]}>
                        {picture && (
                          <img
                            src={picture}
                            alt={entry?.names[locale] ?? ''}
                            width={48}
                            height={48}
                            loading="lazy"
                          />
                        )}
                      </li>
                    )
                  })}
                </ul>
              </div>
              <div className="admin-row-actions">
                <a
                  className="btn small"
                  href={path(`/team/shared/${team.shareToken}`)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ArrowSquareOutIcon size={18} weight="duotone" aria-hidden />
                  {t.admin.open}
                </a>
                <button
                  type="button"
                  className="btn small danger"
                  onClick={() =>
                    setPending({
                      title: t.admin.unshareTitle(team.name),
                      text: t.admin.unshareText,
                      confirm: t.admin.unshare,
                      destructive: true,
                      run: () => unshareTeam(team.id),
                    })
                  }
                >
                  <LinkBreakIcon size={18} weight="duotone" aria-hidden />
                  {t.admin.unshare}
                </button>
              </div>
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
