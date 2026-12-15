import { CaretLeftIcon, CaretRightIcon, RowsIcon } from '@phosphor-icons/react'
import { formatNumber, useI18n } from '@/shared/i18n/i18n'
import { PAGE_SIZE, pageNumbers } from './pages'

interface Props {
  page: number
  count: number
  total: number
  onPage: (page: number) => void
  onShowAll: () => void
}

/** The pages of the results, the range shown, and the choice to see everything on one page. */
export function Pagination({ page, count, total, onPage, onShowAll }: Props) {
  const { t, locale } = useI18n()
  const first = (page - 1) * PAGE_SIZE + 1
  const last = Math.min(page * PAGE_SIZE, total)

  return (
    <div className="pagination">
      <p className="pagination-range">
        {t.list.range(
          formatNumber(first, locale),
          formatNumber(last, locale),
          formatNumber(total, locale),
        )}
      </p>
      {count > 1 && (
        <nav className="pages" aria-label={t.list.pages}>
          <button
            type="button"
            className="page-step"
            aria-label={t.list.previous}
            disabled={page === 1}
            onClick={() => onPage(page - 1)}
          >
            <CaretLeftIcon size={18} weight="bold" aria-hidden />
          </button>
          <ol>
            {pageNumbers(page, count).map((number, index) =>
              number === null ? (
                <li key={`gap-${index}`} className="page-gap" aria-hidden>
                  …
                </li>
              ) : (
                <li key={number}>
                  <button
                    type="button"
                    aria-label={t.list.page(number)}
                    aria-current={number === page ? 'page' : undefined}
                    onClick={() => onPage(number)}
                  >
                    {number}
                  </button>
                </li>
              ),
            )}
          </ol>
          <span className="page-of">{t.list.pageOf(page, count)}</span>
          <button
            type="button"
            className="page-step"
            aria-label={t.list.next}
            disabled={page === count}
            onClick={() => onPage(page + 1)}
          >
            <CaretRightIcon size={18} weight="bold" aria-hidden />
          </button>
        </nav>
      )}
      {count > 1 && (
        <button type="button" className="linkish" onClick={onShowAll}>
          <RowsIcon size={16} weight="bold" aria-hidden />
          {t.list.showAll}
        </button>
      )}
    </div>
  )
}
