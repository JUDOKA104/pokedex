import type { PokemonDetails } from '@/shared/api/types'
import { formatNumber, useI18n } from '@/shared/i18n/i18n'
import { roman } from '@/shared/lib/text'

export function ProfilePanel({ details }: { details: PokemonDetails }) {
  const { t, locale } = useI18n()
  const female =
    details.genderRate === null || details.genderRate < 0 ? null : (details.genderRate / 8) * 100
  const value = (data: number | string | null | undefined) =>
    data === null || data === undefined ? '—' : data

  return (
    <section className="panel" aria-labelledby="profile-title">
      <div className="panel-head">
        <h2 id="profile-title">{t.detail.profile}</h2>
      </div>
      <dl className="profile">
        <div>
          <dt>{t.detail.gender}</dt>
          <dd>
            {female === null
              ? t.detail.genderless
              : t.detail.genderValue(
                  formatNumber(100 - female, locale),
                  formatNumber(female, locale),
                )}
          </dd>
          {female !== null && (
            <span className="gender" aria-hidden>
              <i style={{ width: `${100 - female}%` }} />
              <i style={{ width: `${female}%` }} />
            </span>
          )}
        </div>
        <div>
          <dt>{t.detail.eggGroups}</dt>
          <dd>{details.eggGroups.map((group) => group.name).join(', ') || '—'}</dd>
        </div>
        <div>
          <dt>{t.detail.hatch}</dt>
          <dd>{details.hatchCounter === null ? '—' : t.detail.hatchValue(details.hatchCounter)}</dd>
        </div>
        <div>
          <dt>{t.detail.growth}</dt>
          <dd>
            {value(
              details.growthRate && (t.detail.growths[details.growthRate] ?? details.growthRate),
            )}
          </dd>
        </div>
        <div>
          <dt>{t.detail.happiness}</dt>
          <dd>{value(details.baseHappiness)}</dd>
        </div>
        <div>
          <dt>{t.detail.baseExperience}</dt>
          <dd>{value(details.baseExperience)}</dd>
        </div>
        <div>
          <dt>{t.detail.generation}</dt>
          <dd>{roman(details.generation)}</dd>
        </div>
      </dl>
    </section>
  )
}
