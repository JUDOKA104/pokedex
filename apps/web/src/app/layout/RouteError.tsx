import { WarningIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { isRouteErrorResponse, Link, useRouteError } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import './layout.css'

/** An address that leads nowhere, or an API that does not answer. */
export function RouteError() {
  const error = useRouteError()
  const { t } = useI18n()
  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFound />
  }
  // Offline, a screen not seen yet (or a part of the app not loaded yet) cannot open.
  const offline = !navigator.onLine

  return (
    <div className="container">
      <div className="empty route-error">
        <WarningIcon size={40} weight="duotone" aria-hidden />
        <h1>{offline ? t.offline.title : t.errors.title}</h1>
        <p>{offline ? t.offline.text : t.errors.text}</p>
        <button type="button" className="btn small solid" onClick={() => window.location.reload()}>
          {t.common.retry}
        </button>
      </div>
    </div>
  )
}

/**
 * An address that leads nowhere. Also what a page kept for some accounts shows to the others: the same
 * screen, the same title, so that nothing tells them the address exists.
 */
export function NotFound() {
  const { t, path } = useI18n()

  useEffect(() => {
    document.title = `${t.errors.notFoundTitle} · Pokédex`
  }, [t])

  return (
    <div className="container">
      <div className="empty route-error">
        <WarningIcon size={40} weight="duotone" aria-hidden />
        <h1>{t.errors.notFoundTitle}</h1>
        <p>{t.errors.notFoundText}</p>
        <Link to={path('/')} className="btn small solid">
          {t.common.backHome}
        </Link>
      </div>
    </div>
  )
}
