import { useEffect, useLayoutEffect, useRef } from 'react'
import { Link } from 'react-router'
import { stillSprite } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import { FormBadge } from '@/features/pokedex/ui/FormBadge'
import type { FormSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { useScrollEdges } from '@/shared/lib/useScrollEdges'

interface Props {
  forms: FormSummary[]
  current: number
  shiny: boolean
}

/** Every form of the species: Mega Evolutions, Gigantamax, regional forms… one click away. */
export function FormsRail({ forms, current, shiny }: Props) {
  const { t, path } = useI18n()
  const { byId } = usePokedex()
  const rail = useRef<HTMLUListElement>(null)
  const clickedAt = useRef<number | null>(null)

  // Another form may take more room above the rail (a longer name, a badge): the page scrolls by as much,
  // so the rail stays under the pointer instead of jumping down.
  useLayoutEffect(() => {
    const before = clickedAt.current
    clickedAt.current = null
    if (before === null || !rail.current) return
    const shift = rail.current.getBoundingClientRect().top - before
    if (shift !== 0) window.scrollBy({ top: shift, behavior: 'instant' })
  }, [current])

  // The form shown in view in the rail, also when it is far along (a Gigantamax after the Megas).
  useEffect(() => {
    const list = rail.current
    const shown = list?.querySelector<HTMLElement>('[aria-current="page"]')?.parentElement
    if (!list || !shown) return
    const left = shown.offsetLeft
    if (left < list.scrollLeft || left + shown.offsetWidth > list.scrollLeft + list.clientWidth) {
      list.scrollTo({ left: left - 24, behavior: 'instant' })
    }
  }, [current])
  useScrollEdges(rail)

  if (forms.length < 2) {
    return null
  }

  return (
    <div className="forms-band">
      <h2 id="forms-title">{t.detail.formsTitle(forms.length)}</h2>
      <ul className="forms-rail" aria-labelledby="forms-title" ref={rail}>
        {forms.map((form) => {
          const entry = byId.get(form.id)
          const picture = (entry && stillSprite(entry, shiny)) ?? form.sprite
          return (
            <li key={form.id}>
              <Link
                to={path(`/pokemon/${form.slug}`)}
                preventScrollReset
                onClick={() => {
                  clickedAt.current = rail.current?.getBoundingClientRect().top ?? null
                }}
                aria-current={form.id === current ? 'page' : undefined}
              >
                {picture && <img src={picture} alt="" width={84} height={84} loading="lazy" />}
                <b>{form.formName ?? form.name}</b>
                <FormBadge kind={form.kind} />
                {form.item && (
                  <span className="form-item">
                    {form.item.sprite && (
                      <img
                        src={form.item.sprite}
                        alt=""
                        width={24}
                        height={24}
                        loading="lazy"
                        data-pixelated="true"
                      />
                    )}
                    {form.item.name}
                  </span>
                )}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
