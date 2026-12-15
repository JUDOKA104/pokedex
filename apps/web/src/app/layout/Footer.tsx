import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'

export function Footer() {
  const { t, path } = useI18n()

  return (
    <footer className="foot">
      <div className="container foot-bar">
        <p>{t.footer.legal}</p>
        <div className="foot-side">
          <p>{t.footer.project}</p>
          <nav className="foot-links" aria-label={t.footer.links}>
            <Link to={path('/legal')}>{t.legal.noticeLink}</Link>
            <Link to={path('/privacy')}>{t.legal.privacyLink}</Link>
          </nav>
        </div>
      </div>
    </footer>
  )
}
