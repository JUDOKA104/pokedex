import { ShuffleIcon } from '@phosphor-icons/react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { usePokedex } from '@/features/pokedex/pokedex'
import { useI18n } from '@/shared/i18n/i18n'
import { forecast, readTeam, readTrainer } from './duel'
import { ScrollRegion } from '@/shared/ui/ScrollRegion'
import { EncounterHead } from './EncounterHead'
import { TeamRow } from './TeamRow'
import { useMyTeam } from './useMyTeam'
import './encounter.css'

/**
 * The active team of the visitor against another: from the address (?team=6,9,3&name=Sacha), as the QR
 * code of a meeting or a link gives it, or drawn at random.
 */
export function DuelPage() {
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const mine = useMyTeam()
  const theirs = readTeam(params.get('team'), pokedex.byId)
  const trainer = readTrainer(params.get('name'))
  const theirLabel = trainer === '' ? t.duel.theirs : t.duel.theirsOf(trainer)

  const randomTeam = () => {
    const pool = pokedex.species.filter((entry) => entry.sprite !== null)
    const ids = new Set<number>()
    while (ids.size < 6 && ids.size < pool.length) {
      ids.add(pool[Math.floor(Math.random() * pool.length)]!.id)
    }
    navigate({ search: `?team=${[...ids].join(',')}` }, { replace: true })
  }

  const result =
    mine && mine.length > 0 && theirs.length > 0 ? forecast(pokedex.efficacy, mine, theirs) : null
  const percent = result ? Math.round(result.chance * 100) : 50
  const verdict = !result
    ? ''
    : result.chance > 0.55
      ? t.duel.advantageYou
      : result.chance < 0.45
        ? t.duel.advantageThem
        : t.duel.balanced

  return (
    <div className="container encounter-page">
      <EncounterHead title={t.duel.title} intro={t.duel.intro} />

      {mine === null ? (
        <p className="empty">{t.common.loading}</p>
      ) : mine.length === 0 ? (
        <div className="empty">
          <p>{t.duel.noTeam}</p>
          <Link to={path('/team')} className="btn small solid">
            {t.duel.toTeam}
          </Link>
        </div>
      ) : (
        <>
          <div className="duel-sides">
            <section className="panel duel-side" aria-labelledby="duel-mine">
              <h2 id="duel-mine">{t.duel.mine}</h2>
              <TeamRow members={mine} label={t.duel.mine} />
            </section>
            <section className="panel duel-side" aria-labelledby="duel-theirs">
              <div className="duel-side-head">
                <h2 id="duel-theirs">{theirLabel}</h2>
                <button type="button" className="btn small" onClick={randomTeam}>
                  <ShuffleIcon size={18} weight="bold" aria-hidden />
                  {t.duel.random}
                </button>
              </div>
              {theirs.length > 0 ? (
                <TeamRow members={theirs} label={theirLabel} />
              ) : (
                <p className="duel-muted">{t.duel.noOpponent}</p>
              )}
            </section>
          </div>

          {result && (
            <>
              <section className="panel duel-forecast" aria-labelledby="duel-chances">
                <h2 id="duel-chances">{t.duel.chances}</h2>
                <p className="duel-verdict">{verdict}</p>
                <div className="duel-bar" aria-hidden>
                  <span style={{ width: `${percent}%` }} />
                </div>
                <p className="duel-percents">
                  <span>
                    {t.duel.you} {percent} %
                  </span>
                  <span>
                    {100 - percent} % {t.duel.them}
                  </span>
                </p>
              </section>

              <section className="panel" aria-labelledby="duel-answers">
                <div className="panel-head">
                  <h2 id="duel-answers">{t.duel.answers}</h2>
                  <p>{t.duel.answersNote}</p>
                </div>
                <ul className="duel-answers" data-count={theirs.length}>
                  {result.answers.map(({ theirs: j, mine: i, edge }) => (
                    <li key={theirs[j]!.id} className={edge > 0 ? 'good' : edge < 0 ? 'bad' : ''}>
                      <span>{t.duel.answer(mine[i]!.names[locale], theirs[j]!.names[locale])}</span>
                      <b>{formatEdge(edge, locale)}</b>
                    </li>
                  ))}
                </ul>
              </section>

              <section className="panel" aria-labelledby="duel-matrix">
                <div className="panel-head">
                  <h2 id="duel-matrix">{t.duel.matrix}</h2>
                  <p>{t.duel.matrixNote}</p>
                </div>
                <ScrollRegion labelledBy="duel-matrix">
                  <table className="duel-matrix">
                    <thead>
                      <tr>
                        <th scope="col">{t.duel.myMember}</th>
                        {theirs.map((entry) => (
                          <th key={entry.id} scope="col">
                            {entry.names[locale]}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {mine.map((member, i) => (
                        <tr key={member.id}>
                          <th scope="row">{member.names[locale]}</th>
                          {result.edges[i]!.map((edge, j) => (
                            <td
                              key={theirs[j]!.id}
                              className={edge > 0.5 ? 'good' : edge < -0.5 ? 'bad' : ''}
                            >
                              {formatEdge(edge, locale)}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </ScrollRegion>
              </section>
            </>
          )}
        </>
      )}
    </div>
  )
}

function formatEdge(edge: number, locale: string): string {
  const text = Math.abs(edge).toLocaleString(locale, { maximumFractionDigits: 1 })
  return edge > 0 ? `+${text}` : edge < 0 ? `−${text}` : '0'
}
