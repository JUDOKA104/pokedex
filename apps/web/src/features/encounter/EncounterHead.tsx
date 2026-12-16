import { CaretLeftIcon } from '@phosphor-icons/react'
import { useEffect } from 'react'
import { Link } from 'react-router'
import { useI18n } from '@/shared/i18n/i18n'

/** The title of a mode, with the way back to the three modes. */
export function EncounterHead({ title, intro }: { title: string; intro: string }) {
  const { t, path } = useI18n()

  useEffect(() => {
    document.title = `${title} · Pokédex`
  }, [title])

  return (
    <header className="encounter-head">
      <Link to={path('/encounter')} className="encounter-back">
        <CaretLeftIcon size={16} weight="bold" aria-hidden />
        {t.encounter.back}
      </Link>
      <h1>{title}</h1>
      <p className="encounter-intro">{intro}</p>
    </header>
  )
}
