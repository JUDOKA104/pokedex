import { useI18n } from '@/shared/i18n/i18n'

export function Footer() {
  const { t } = useI18n()

  return (
    <footer className="foot">
      <div className="container foot-bar">
        <p>{t.footer.legal}</p>
        <p>{t.footer.project}</p>
      </div>
    </footer>
  )
}
