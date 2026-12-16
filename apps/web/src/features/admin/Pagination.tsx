import { CaretLeftIcon, CaretRightIcon } from '@phosphor-icons/react'
import { useI18n } from '@/shared/i18n/i18n'

interface Props {
  page: number
  total: number
  pageSize: number
  onPage: (page: number) => void
}

/** Previous and next, under a list of the administration; nothing when everything fits on one page. */
export function Pagination({ page, total, pageSize, onPage }: Props) {
  const { t } = useI18n()
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages === 1) return null

  return (
    <nav className="admin-pages" aria-label={t.admin.page(page, pages)}>
      <button
        type="button"
        className="btn small"
        disabled={page <= 1}
        onClick={() => onPage(page - 1)}
        aria-label={t.admin.previous}
      >
        <CaretLeftIcon size={18} weight="bold" aria-hidden />
      </button>
      <span aria-live="polite">{t.admin.page(page, pages)}</span>
      <button
        type="button"
        className="btn small"
        disabled={page >= pages}
        onClick={() => onPage(page + 1)}
        aria-label={t.admin.next}
      >
        <CaretRightIcon size={18} weight="bold" aria-hidden />
      </button>
    </nav>
  )
}
