import { CheckIcon, CopyIcon, DownloadSimpleIcon } from '@phosphor-icons/react'
import { useState } from 'react'
import { useI18n } from '@/shared/i18n/i18n'

/** The backup codes, shown once: to copy or download before the dialog closes. */
export function BackupCodes({ codes }: { codes: string[] }) {
  const { t } = useI18n()
  const [copied, setCopied] = useState(false)
  const text = codes.join('\n')

  const copy = () => {
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => setCopied(false),
    )
  }

  const download = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(
      new Blob([`${t.security.backupFile}\n\n${text}\n`], { type: 'text/plain' }),
    )
    link.download = 'pokedex-backup-codes.txt'
    link.click()
    // Not at once: some browsers would cancel the download.
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000)
  }

  return (
    <div className="backup-codes">
      <ol aria-label={t.security.backupTitle}>
        {codes.map((code) => (
          <li key={code}>
            <code>{code}</code>
          </li>
        ))}
      </ol>
      <div className="backup-actions">
        <button type="button" className="btn small" onClick={copy}>
          {copied ? (
            <CheckIcon size={18} weight="bold" aria-hidden />
          ) : (
            <CopyIcon size={18} weight="duotone" aria-hidden />
          )}
          {copied ? t.security.copied : t.security.copy}
        </button>
        <button type="button" className="btn small" onClick={download}>
          <DownloadSimpleIcon size={18} weight="duotone" aria-hidden />
          {t.security.download}
        </button>
      </div>
    </div>
  )
}
