import { CopyIcon } from '@phosphor-icons/react'
import { usePokedex } from '@/features/pokedex/pokedex'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { showToast } from '@/shared/toast/toasts'
import { showdownTeam } from './showdown'

/** The team as text for Pokémon Showdown: shown, so that it can also be selected by hand. */
export function ShowdownPanel({ members }: { members: PokemonSummary[] }) {
  const { t } = useI18n()
  const pokedex = usePokedex()
  const text = showdownTeam(members, pokedex)

  const copy = () =>
    navigator.clipboard
      .writeText(text)
      .then(() => showToast({ message: t.team.showdownCopied }))
      .catch(() => undefined)

  return (
    <section className="panel showdown" aria-labelledby="showdown-title">
      <div className="panel-head">
        <h2 id="showdown-title">{t.team.showdownTitle}</h2>
      </div>
      {members.length > 0 ? (
        <>
          <p className="solo">{t.team.showdownText}</p>
          <textarea
            readOnly
            value={text}
            rows={Math.min(members.length * 2, 11)}
            spellCheck={false}
            aria-label={t.team.showdownLabel}
            onFocus={(event) => event.target.select()}
          />
          <button type="button" className="btn small" onClick={() => void copy()}>
            <CopyIcon size={18} weight="duotone" aria-hidden />
            {t.team.showdownCopy}
          </button>
        </>
      ) : (
        <p className="solo">{t.team.showdownEmpty}</p>
      )}
    </section>
  )
}
