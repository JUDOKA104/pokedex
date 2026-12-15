import type { Ability } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'

export function AbilitiesPanel({ abilities }: { abilities: Ability[] }) {
  const { t } = useI18n()

  return (
    <section className="panel" aria-labelledby="abilities-title">
      <div className="panel-head">
        <h2 id="abilities-title">{t.detail.abilities}</h2>
      </div>
      <ul className="abilities">
        {abilities.map((ability) => (
          <li key={ability.slug}>
            <b>{ability.name}</b>
            {ability.hidden && <span className="badge">{t.detail.hidden}</span>}
            {ability.description && <p>{ability.description}</p>}
          </li>
        ))}
      </ul>
    </section>
  )
}
