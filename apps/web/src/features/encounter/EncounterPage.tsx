import { HandshakeIcon, PawPrintIcon, SwordIcon, type Icon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'
import './encounter.css'

export function EncounterPage() {
  const { t, path } = useI18n()
  const modes: { to: string; title: string; text: string; icon: Icon }[] = [
    {
      to: '/encounter/wild',
      title: t.encounter.wildTitle,
      text: t.encounter.wildText,
      icon: PawPrintIcon,
    },
    {
      to: '/encounter/duel',
      title: t.encounter.duelTitle,
      text: t.encounter.duelText,
      icon: SwordIcon,
    },
    {
      to: '/encounter/meet',
      title: t.encounter.meetTitle,
      text: t.encounter.meetText,
      icon: HandshakeIcon,
    },
  ]

  useEffect(() => {
    document.title = `${t.encounter.kicker} · Pokédex`
  }, [t])

  return (
    <div className="container encounter-page">
      <header className="encounter-head">
        <p className="kicker">{t.encounter.kicker}</p>
        <h1>{t.encounter.title}</h1>
        <p className="encounter-intro">{t.encounter.intro}</p>
      </header>
      <ul className="encounter-modes">
        {modes.map(({ to, title, text, icon: ModeIcon }) => (
          <li key={to}>
            <Link to={path(to)} className="panel encounter-mode">
              <ModeIcon size={36} weight="duotone" aria-hidden />
              <h2>{title}</h2>
              <p>{text}</p>
              <span className="btn small solid" aria-hidden>
                {t.encounter.open}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}
