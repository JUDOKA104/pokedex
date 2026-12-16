import { type CSSProperties, useEffect, useRef } from 'react'
import { useI18n } from '@/shared/i18n/i18n'
import { usePokedex } from '../pokedex'
import { typeColor } from '../typeColors'

interface Props {
  selected: string[]
  onChange: (types: string[]) => void
}

/** One or two types: a Pokémon has two at most, so a third choice replaces the first. */
export function TypeFilter({ selected, onChange }: Props) {
  const { types } = usePokedex()
  const { t, locale } = useI18n()

  const row = useRef<HTMLDivElement>(null)

  // On a phone the types scroll in one row: the chosen one comes into view (an address with ?types=dragon).
  const first = selected[0]
  useEffect(() => {
    const chips = row.current
    const chosen = chips?.querySelector<HTMLElement>('[aria-pressed="true"]:not(.all)')
    if (chips && chosen && chips.scrollWidth > chips.clientWidth) {
      chips.scrollTo({ left: chosen.offsetLeft - chips.clientWidth / 2 + chosen.offsetWidth / 2 })
    }
  }, [first])

  const toggle = (type: string) =>
    onChange(
      selected.includes(type)
        ? selected.filter((candidate) => candidate !== type)
        : [...selected, type].slice(-2),
    )

  return (
    <div className="chips" role="group" aria-label={t.list.typeFilter} ref={row}>
      <button
        type="button"
        className="pill all"
        aria-pressed={selected.length === 0}
        onClick={() => onChange([])}
      >
        {t.list.allTypes}
      </button>
      {types.map((type) => (
        <button
          key={type.slug}
          type="button"
          className="pill"
          aria-pressed={selected.includes(type.slug)}
          style={{ '--c': typeColor(type.slug) } as CSSProperties}
          onClick={() => toggle(type.slug)}
        >
          {type.icon && <img src={type.icon} alt="" width={30} height={30} />}
          {type.names[locale]}
        </button>
      ))}
    </div>
  )
}
