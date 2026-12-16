import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { prefetchDetails } from '@/features/pokemon/details'
import { useTeam } from '@/features/team/useTeam'
import type { PokemonSummary } from '@/shared/api/types'
import { getLocale, useI18n } from '@/shared/i18n/i18n'
import { CardMenu } from './CardMenu'
import { PAGE_SIZE } from './pages'
import { Pagination } from './Pagination'
import { PokemonCard } from './PokemonCard'

/** On one long page, the cards come by batches as the end of the page nears. */
const BATCH = 48

/** The cards on screen before any scroll, on a wide screen: their pictures load first. */
const FIRST_ROW = 8

/** How many cards each visited long list showed: back on it, it is as long as it was, at the same place. */
const shownByVisit = new Map<string, number>()

interface Props {
  entries: PokemonSummary[]
  shiny: boolean
  animated: boolean
  /** Every result on one page, or the given page of them. */
  all: boolean
  page: number
  onPage: (page: number) => void
  onShowAll: (all: boolean) => void
}

export function PokemonGrid({ entries, shiny, animated, all, page, onPage, onShowAll }: Props) {
  const { t } = useI18n()
  const { key } = useLocation()
  const team = useTeam()
  const [shown, setShown] = useState(() => shownByVisit.get(key) ?? BATCH)
  const [menu, setMenu] = useState<{ entry: PokemonSummary; x: number; y: number } | null>(null)
  const sentinel = useRef<HTMLDivElement>(null)
  const returnFocus = useRef<HTMLElement | null>(null)
  const pageCount = Math.ceil(entries.length / PAGE_SIZE)
  const visible = all
    ? entries.slice(0, shown)
    : entries.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  useEffect(() => {
    shownByVisit.set(key, shown)
  }, [key, shown])

  // On one long page, the next cards load before its end comes into view.
  useEffect(() => {
    const target = sentinel.current
    if (!all || !target || shown >= entries.length) {
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => entry?.isIntersecting && setShown((count) => count + BATCH),
      { rootMargin: '800px' },
    )
    observer.observe(target)
    return () => observer.disconnect()
  }, [all, entries.length, shown])

  const openMenu = useCallback((entry: PokemonSummary, x: number, y: number) => {
    returnFocus.current = document.activeElement as HTMLElement | null
    setMenu({ entry, x, y })
  }, [])
  const closeMenu = useCallback(() => {
    setMenu(null)
    returnFocus.current?.focus({ preventScroll: true })
  }, [])
  const intent = useCallback((entry: PokemonSummary) => prefetchDetails(entry.id, getLocale()), [])

  return (
    <>
      <ul className={`grid${animated ? ' animated' : ''}`}>
        {visible.map((entry, index) => (
          <PokemonCard
            key={entry.id}
            entry={entry}
            priority={index < FIRST_ROW}
            shiny={shiny}
            animated={animated}
            inTeam={team.has(entry.id)}
            onToggleTeam={team.toggle}
            onMenu={openMenu}
            onIntent={intent}
          />
        ))}
      </ul>
      {!all && (
        <Pagination
          page={page}
          count={pageCount}
          total={entries.length}
          onPage={onPage}
          onShowAll={() => onShowAll(true)}
        />
      )}
      {all && (
        <div className="more" ref={sentinel}>
          {entries.length > 0 && (
            <>
              <div
                className="progress"
                role="progressbar"
                aria-label={t.list.shownOf(visible.length, entries.length)}
                aria-valuemin={0}
                aria-valuemax={entries.length}
                aria-valuenow={visible.length}
              >
                <span style={{ width: `${(visible.length / entries.length) * 100}%` }} />
              </div>
              <span>{t.list.shownOf(visible.length, entries.length)}</span>
              {visible.length < entries.length && (
                <button
                  type="button"
                  className="btn small"
                  onClick={() => setShown((count) => count + BATCH)}
                >
                  {t.list.showMore}
                </button>
              )}
              {pageCount > 1 && (
                <button type="button" className="linkish" onClick={() => onShowAll(false)}>
                  {t.list.showPaged}
                </button>
              )}
            </>
          )}
        </div>
      )}
      {menu && (
        <CardMenu
          {...menu}
          shiny={shiny}
          inTeam={team.has(menu.entry.id)}
          onToggleTeam={team.toggle}
          onClose={closeMenu}
        />
      )}
    </>
  )
}
