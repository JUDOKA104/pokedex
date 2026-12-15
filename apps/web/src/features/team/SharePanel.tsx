import { CopyIcon, LinkIcon, LockIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { shareTeam, type ActiveTeam } from './teams'

/** A saved team can be shown to anyone who has its link; private again in one click. */
export function SharePanel({ team }: { team: ActiveTeam }) {
  const { t } = useI18n()
  const [busy, setBusy] = useState(false)
  const link = team.shareToken
    ? new URL(`/team/shared/${team.shareToken}`, window.location.origin).href
    : null

  const copy = (href: string) =>
    navigator.clipboard
      .writeText(href)
      .then(() => showToast({ message: t.team.shareCopied }))
      .catch(() => undefined)

  const toggle = async (shared: boolean) => {
    setBusy(true)
    try {
      const token = await shareTeam(team.id!, shared)
      if (token) {
        await copy(new URL(`/team/shared/${token}`, window.location.origin).href)
      } else {
        showToast({ message: t.team.shareStopped })
      }
    } catch (error) {
      showToast({ message: errorMessage(error, t), tone: 'warning' })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="panel share" aria-labelledby="share-title">
      <div className="panel-head">
        <h2 id="share-title">{t.team.shareTitle}</h2>
      </div>
      {link ? (
        <>
          <p className="solo">{t.team.shareOn}</p>
          <div className="share-link">
            <input
              readOnly
              value={link}
              aria-label={t.team.shareTitle}
              onFocus={(event) => event.target.select()}
            />
            <button type="button" className="btn small" onClick={() => void copy(link)}>
              <CopyIcon size={18} weight="duotone" aria-hidden />
              {t.team.copyShareLink}
            </button>
          </div>
          <button
            type="button"
            className="linkish"
            disabled={busy}
            onClick={() => void toggle(false)}
          >
            <LockIcon size={16} weight="duotone" aria-hidden />
            {t.team.stopSharing}
          </button>
        </>
      ) : (
        <>
          <p className="solo">{t.team.shareOff}</p>
          <button
            type="button"
            className="btn small"
            disabled={busy || !team.saved}
            onClick={() => void toggle(true)}
          >
            <LinkIcon size={18} weight="duotone" aria-hidden />
            {t.team.share}
          </button>
        </>
      )}
    </section>
  )
}
