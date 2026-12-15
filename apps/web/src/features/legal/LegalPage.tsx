import { ArrowSquareOutIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import './legal.css'

/** The legal notice or the privacy policy: a reading column, and its sections listed beside it. */
export function LegalPage({ page }: { page: 'notice' | 'privacy' }) {
  const { t, path } = useI18n()
  const text = t.legal[page]

  useEffect(() => {
    document.title = `${text.title} · Pokédex`
  }, [text.title])

  return (
    <div className="container legal">
      <header className="legal-head">
        <h1>{text.title}</h1>
        <p>{text.intro}</p>
        <p className="legal-updated">{text.updated}</p>
      </header>
      <div className="legal-layout">
        <nav className="legal-toc" aria-labelledby="legal-toc-title">
          <h2 id="legal-toc-title">{t.legal.contents}</h2>
          <ol>
            {text.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`}>{section.title}</a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="legal-body">
          {text.sections.map((section) => (
            <section key={section.id} id={section.id} aria-labelledby={`${section.id}-title`}>
              <h2 id={`${section.id}-title`}>{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph}>{paragraph}</p>
              ))}
              {section.list && (
                <ul>
                  {section.list.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
              {section.links && (
                <p className="legal-links">
                  {section.links.map((link) =>
                    link.href.startsWith('/') ? (
                      <Link key={link.href} to={path(link.href)}>
                        {link.label}
                      </Link>
                    ) : (
                      // Another site opens in a new tab, which gets no hold on this page.
                      <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer">
                        {link.label}
                        <ArrowSquareOutIcon size={14} weight="bold" aria-hidden />
                        <span className="sr-only">{t.legal.newTab}</span>
                      </a>
                    ),
                  )}
                </p>
              )}
            </section>
          ))}
          <p className="legal-other">
            <Link to={path(page === 'notice' ? '/privacy' : '/legal')}>
              {page === 'notice' ? t.legal.privacyLink : t.legal.noticeLink}
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
