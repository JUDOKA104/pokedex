import { DownloadSimpleIcon, ShieldCheckIcon } from '@phosphor-icons/react'
import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'

/** Right of access: the whole account in one file, served by the API with the session cookie. */
export function DataPanel() {
  const { t, path } = useI18n()

  return (
    <section className="panel account-data" aria-labelledby="account-data-title">
      <div className="panel-head">
        <h2 id="account-data-title">{t.account.dataTitle}</h2>
      </div>
      <p>{t.account.dataText}</p>
      <div className="account-links">
        <a className="btn small" href="/api/account/export" download="pokedex-account.json">
          <DownloadSimpleIcon size={18} weight="bold" aria-hidden />
          {t.account.export}
        </a>
        <Link className="linkish" to={path('/privacy')}>
          <ShieldCheckIcon size={16} weight="duotone" aria-hidden />
          {t.account.privacyLink}
        </Link>
      </div>
    </section>
  )
}
