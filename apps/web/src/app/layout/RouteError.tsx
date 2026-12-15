import { WarningIcon } from '@phosphor-icons/react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import './layout.css'

/** An address that leads nowhere, or an API that does not answer. */
export function RouteError() {
  const error = useRouteError()
  const { t, path } = useI18n()
  const missing = isRouteErrorResponse(error) && error.status === 404

  return (
    <div className="container">
      <div className="empty route-error">
        <WarningIcon size={40} weight="duotone" aria-hidden />
        <h1>{missing ? t.errors.notFoundTitle : t.errors.title}</h1>
        <p>{missing ? t.errors.notFoundText : t.errors.text}</p>
        {missing ? (
          <Link to={path('/')} className="btn small solid">
            {t.common.backHome}
          </Link>
        ) : (
          <button
            type="button"
            className="btn small solid"
            onClick={() => window.location.reload()}
          >
            {t.common.retry}
          </button>
        )}
      </div>
    </div>
  )
}
