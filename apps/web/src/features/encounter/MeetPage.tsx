import { LinkIcon } from '@phosphor-icons/react'
import { useId } from 'react'
import { Link } from 'react-router'
import { localePath, useI18n } from '@/shared/i18n/i18n'
import { createPersistedStore, useStore } from '@/shared/lib/store'
import { showToast } from '@/shared/toast/toasts'
import { QrCode } from '@/shared/ui/QrCode'
import { readTrainer } from './duel'
import { EncounterHead } from './EncounterHead'
import { TeamRow } from './TeamRow'
import { useMyTeam } from './useMyTeam'
import './encounter.css'

const trainerStore = createPersistedStore<string>(
  'pokedex.trainer',
  () => '',
  (saved) => (typeof saved === 'string' ? readTrainer(saved) : null),
)

/**
 * The QR code of the active team: an address of the duel, with the team (and the name) in it. The other
 * trainer's phone opens it with its own camera: nothing to install, no account, nothing sent to the API.
 */
export function MeetPage() {
  const { t } = useI18n()
  const mine = useMyTeam()
  const trainer = useStore(trainerStore)
  const nameId = useId()
  const hintId = useId()

  // Commas as they are: a shorter address, so a QR code easier to scan.
  const link = new URL(localePath('/encounter/duel'), window.location.origin)
  link.search = `?team=${(mine ?? []).map((entry) => entry.id).join(',')}${
    readTrainer(trainer) === '' ? '' : `&name=${encodeURIComponent(readTrainer(trainer))}`
  }`

  const copy = () => {
    navigator.clipboard
      .writeText(link.href)
      .then(() => showToast({ message: t.meet.copied }))
      .catch(() => undefined)
  }

  return (
    <div className="container encounter-page">
      <EncounterHead title={t.meet.title} intro={t.meet.intro} />
      {mine === null ? (
        <p className="empty">{t.common.loading}</p>
      ) : mine.length === 0 ? (
        <NoTeam />
      ) : (
        <div className="meet-layout">
          <section className="panel meet-card" aria-label={t.meet.qr}>
            <div className="meet-qr">
              <QrCode value={link.href} label={t.meet.qr} failed={t.meet.qrFailed} />
            </div>
            <button type="button" className="btn small" onClick={copy}>
              <LinkIcon size={18} weight="duotone" aria-hidden />
              {t.meet.copy}
            </button>
          </section>
          <section className="panel meet-card" aria-labelledby="meet-team">
            <div className="field">
              <label htmlFor={nameId}>{t.meet.name}</label>
              <input
                id={nameId}
                type="text"
                maxLength={24}
                autoComplete="nickname"
                aria-describedby={hintId}
                value={trainer}
                onChange={(event) =>
                  trainerStore.set(Array.from(event.target.value).slice(0, 24).join(''))
                }
              />
              <p id={hintId} className="hint">
                {t.meet.nameHint}
              </p>
            </div>
            <h2 id="meet-team">{t.meet.team}</h2>
            <TeamRow members={mine} label={t.meet.team} />
          </section>
        </div>
      )}
    </div>
  )
}

function NoTeam() {
  const { t, path } = useI18n()

  return (
    <div className="empty">
      <p>{t.meet.noTeam}</p>
      <Link to={path('/team')} className="btn small solid">
        {t.meet.toTeam}
      </Link>
    </div>
  )
}
