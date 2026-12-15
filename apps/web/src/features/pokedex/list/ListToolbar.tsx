import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { roman } from '@/shared/lib/text'
import { Select } from '@/shared/ui/Select'
import { Switch } from '@/shared/ui/Switch'
import { displayStore, toggleDisplay } from '../display'
import { usePokedex } from '../pokedex'
import { SORTS, type Filters, type Sort } from '../search'

interface Props {
  filters: Filters
  count: number
  onChange: (filters: Partial<Filters>) => void
  onReset: () => void
}

export function ListToolbar({ filters, count, onChange, onReset }: Props) {
  const { t, locale } = useI18n()
  const { generations } = usePokedex()
  const display = useStore(displayStore)
  const filtered = filters.query !== '' || filters.types.length > 0 || filters.generation !== null

  return (
    <div className="toolbar">
      <p className="meta" aria-live="polite">
        <span>
          <strong>{count.toLocaleString(locale)}</strong> {t.list.results(count)}
        </span>
        {filtered && (
          <button type="button" className="linkish" onClick={onReset}>
            {t.list.resetFilters}
          </button>
        )}
      </p>
      <div className="view">
        <Select
          id="pokedex-generation"
          label={t.list.generation}
          value={filters.generation ?? ''}
          onChange={(event) =>
            onChange({ generation: event.target.value === '' ? null : Number(event.target.value) })
          }
        >
          <option value="">{t.list.allGenerations}</option>
          {generations.map((generation) => (
            <option key={generation} value={generation}>
              {t.list.generationName(roman(generation))}
            </option>
          ))}
        </Select>
        <Select
          id="pokedex-sort"
          label={t.list.sortBy}
          value={filters.sort}
          onChange={(event) => onChange({ sort: event.target.value as Sort })}
        >
          {SORTS.map((sort) => (
            <option key={sort} value={sort}>
              {t.list.sorts[sort]}
            </option>
          ))}
        </Select>
        <div className="switches" role="group" aria-label={t.list.display}>
          <Switch
            checked={display.shiny}
            onChange={() => toggleDisplay('shiny')}
            label={t.list.shiny}
          />
          <Switch
            checked={display.animated}
            onChange={() => toggleDisplay('animated')}
            label={t.list.animated}
            color="var(--success)"
          />
          <Switch
            checked={display.forms}
            onChange={() => toggleDisplay('forms')}
            label={t.list.forms}
            title={t.list.formsHint}
            color="var(--info)"
          />
        </div>
      </div>
    </div>
  )
}
