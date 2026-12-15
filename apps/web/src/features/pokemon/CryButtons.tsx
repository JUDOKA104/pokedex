import { ClockCounterClockwiseIcon, SpeakerHighIcon } from '@phosphor-icons/react'
import type { PokemonDetails } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { playSound, usePlayingSound } from '@/shared/lib/sound'

/** The cry of the latest games, and the one of the older games when it differs. */
export function CryButtons({ cries }: { cries: PokemonDetails['cries'] }) {
  const { t } = useI18n()
  const playing = usePlayingSound()

  return (
    <>
      {cries.latest && (
        <button
          type="button"
          className={`btn${playing === cries.latest ? ' playing' : ''}`}
          onClick={() => playSound(cries.latest!)}
        >
          <SpeakerHighIcon size={20} weight="duotone" aria-hidden />
          {t.detail.cry}
        </button>
      )}
      {cries.legacy && cries.legacy !== cries.latest && (
        <button
          type="button"
          className={`btn${playing === cries.legacy ? ' playing' : ''}`}
          title={t.detail.cryLegacyLabel}
          aria-label={t.detail.cryLegacyLabel}
          onClick={() => playSound(cries.legacy!)}
        >
          <ClockCounterClockwiseIcon size={20} weight="duotone" aria-hidden />
          {t.detail.cryLegacy}
        </button>
      )}
    </>
  )
}
