import { WarningIcon } from '@phosphor-icons/react'
import { errorMessage } from '@/shared/api/errorMessage'
import { useI18n } from '@/shared/i18n/i18n'

/** While a section loads, or why it could not. */
export function LoadState({ loading, error }: { loading: boolean; error: unknown }) {
  const { t } = useI18n()
  if (error !== null) {
    return (
      <p className="alert" role="alert">
        <WarningIcon size={20} weight="duotone" aria-hidden />
        {errorMessage(error, t)}
      </p>
    )
  }

  return loading ? <p className="admin-loading">{t.common.loading}</p> : null
}
