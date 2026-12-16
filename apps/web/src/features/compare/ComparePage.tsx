import { LinkIcon, TrashIcon } from '@phosphor-icons/react'
import { type CSSProperties, useCallback, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { showToast } from '@/shared/toast/toasts'
import { compareStore, MAX_COMPARED, readCompared } from './compare'
import { CompareAbilities } from './CompareAbilities'
import { CompareMatchups } from './CompareMatchups'
import { CompareOverview } from './CompareOverview'
import { ComparePicker } from './ComparePicker'
import { CompareProfile } from './CompareProfile'
import { CompareStats } from './CompareStats'
import { ComparedCard } from './ComparedCard'
import './compare.css'

/**
 * Up to four Pokémon side by side. The address holds the list (/compare?ids=6,9,3), to share it; without
 * one, the comparator opens with the last list of this browser.
 */
export function ComparePage() {
  const { t } = useI18n()
  const pokedex = usePokedex()
  const saved = useStore(compareStore)
  const [params] = useSearchParams()
  const navigate = useNavigate()
  // "?ids=6,9,3", commas as they are: the link stays readable once shared.
  const show = useCallback(
    (value: string) => navigate({ search: value === '' ? '' : `?ids=${value}` }, { replace: true }),
    [navigate],
  )
  const param = params.get('ids')
  const compared = readCompared(param ?? saved.join(','), pokedex)
  const ids = compared.map((entry) => entry.id).join(',')

  // The address and the list of this browser follow each other: a shared link becomes the list.
  useEffect(() => {
    if (param !== ids && !(param === null && ids === '')) {
      show(ids)
    }
    compareStore.set((current) =>
      current.join(',') === ids ? current : ids.split(',').filter(Boolean).map(Number),
    )
  }, [ids, param, show])

  useEffect(() => {
    document.title = `${t.compare.title} · Pokédex`
  }, [t])

  const change = (next: PokemonSummary[]) => {
    show(next.map((entry) => entry.id).join(','))
    compareStore.set(next.map((entry) => entry.id))
  }

  const copyLink = () => {
    navigator.clipboard
      .writeText(window.location.href)
      .then(() => showToast({ message: t.card.linkCopied }))
      .catch(() => undefined)
  }

  return (
    <div className="container compare-page">
      <header className="compare-head">
        <div>
          <p className="kicker">{t.compare.kicker}</p>
          <h1>{t.compare.title}</h1>
          <p className="compare-intro">{t.compare.intro}</p>
        </div>
        {compared.length > 0 && (
          <div className="compare-tools">
            <button type="button" className="btn small" onClick={copyLink}>
              <LinkIcon size={18} weight="duotone" aria-hidden />
              {t.compare.share}
            </button>
            <button type="button" className="btn small" onClick={() => change([])}>
              <TrashIcon size={18} weight="duotone" aria-hidden />
              {t.compare.clear}
            </button>
          </div>
        )}
      </header>

      <ul
        className="compare-picks"
        data-count={compared.length}
        style={{ '--count': compared.length } as CSSProperties}
      >
        {compared.map((entry, index) => (
          <li key={entry.id}>
            <ComparedCard
              entry={entry}
              index={index}
              onRemove={() => change(compared.filter((candidate) => candidate !== entry))}
            />
          </li>
        ))}
      </ul>
      {compared.length < MAX_COMPARED && (
        <ComparePicker exclude={compared} onPick={(entry) => change([...compared, entry])} />
      )}

      {compared.length === 0 ? (
        <p className="empty compare-empty">{t.compare.empty}</p>
      ) : (
        <>
          <CompareOverview compared={compared} />
          <CompareStats compared={compared} />
          <CompareProfile compared={compared} />
          <CompareAbilities compared={compared} />
          <CompareMatchups compared={compared} />
        </>
      )}
    </div>
  )
}
