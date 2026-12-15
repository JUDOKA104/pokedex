import {
  ArrowsClockwiseIcon,
  CubeIcon,
  FilmStripIcon,
  GameControllerIcon,
  ImageIcon,
  SparkleIcon,
} from '@phosphor-icons/react'
import { useState, type CSSProperties } from 'react'
import { displayStore, toggleDisplay } from '@/features/pokedex/display'
import { Sprite } from '@/features/pokedex/ui/Sprite'
import type { PokemonDetails } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { availableViews, stagePicture, stageStore, type View } from './stageViews'

const ICONS: Record<View, typeof ImageIcon> = {
  artwork: ImageIcon,
  home: CubeIcon,
  animated: FilmStripIcon,
  pixel: GameControllerIcon,
}

const SPARKS = [
  [18, 20, 30, 0],
  [80, 26, 22, 0.15],
  [74, 74, 28, 0.3],
  [26, 70, 18, 0.45],
  [52, 12, 16, 0.2],
] as const

/** The Pokémon, large: four renders, Shiny, and the back of its animated sprite. */
export function Stage({ details }: { details: PokemonDetails }) {
  const { t } = useI18n()
  const { shiny } = useStore(displayStore)
  const stage = useStore(stageStore)
  const [sparkle, setSparkle] = useState(0)
  const views = availableViews(details)
  const view = views.includes(stage.view) ? stage.view : (views[0] ?? 'artwork')
  const hasBack = Boolean(details.sprites.animatedBack)
  const back = view === 'animated' && stage.back && hasBack
  const normal = stagePicture(details, view, false, back)
  const shinyPicture = stagePicture(details, view, true, back)
  const showsShiny = shiny && shinyPicture?.src !== normal?.src
  const picture = showsShiny ? shinyPicture : normal

  const toggleShiny = () => {
    toggleDisplay('shiny')
    if (!shiny) setSparkle((count) => count + 1)
  }

  return (
    <div className="stage">
      <div className={`frame ${view}`}>
        <span className="floor" aria-hidden />
        {picture && (
          <Sprite
            key={picture.src}
            src={picture.src}
            alt={t.detail.stageAlt(details.name, t.detail.views[view], showsShiny)}
            width={picture.width ?? undefined}
            height={picture.height ?? undefined}
          />
        )}
        {sparkle > 0 && (
          <span key={sparkle} className="sparks" aria-hidden>
            {SPARKS.map(([x, y, size, delay]) => (
              <i
                key={`${x}-${y}`}
                style={
                  {
                    '--x': `${x}%`,
                    '--y': `${y}%`,
                    '--s': `${size}px`,
                    '--d': `${delay}s`,
                  } as CSSProperties
                }
              />
            ))}
          </span>
        )}
      </div>
      <div className="controls">
        <div className="seg" role="group" aria-label={t.detail.render}>
          {views.map((candidate) => {
            const Icon = ICONS[candidate]
            return (
              <button
                key={candidate}
                type="button"
                aria-pressed={candidate === view}
                onClick={() => stageStore.set({ ...stage, view: candidate })}
              >
                <Icon size={16} weight="duotone" aria-hidden />
                {t.detail.views[candidate]}
              </button>
            )
          })}
        </div>
        <button
          type="button"
          className="btn small shiny"
          aria-pressed={shiny}
          aria-label={t.detail.shinyLabel}
          onClick={toggleShiny}
        >
          <SparkleIcon size={18} weight="duotone" aria-hidden />
          Shiny
        </button>
        {view === 'animated' && hasBack && (
          <div className="seg" role="group" aria-label={t.detail.side}>
            <button
              type="button"
              aria-pressed={!back}
              onClick={() => stageStore.set({ ...stage, back: false })}
            >
              {t.detail.front}
            </button>
            <button
              type="button"
              aria-pressed={back}
              onClick={() => stageStore.set({ ...stage, back: true })}
            >
              <ArrowsClockwiseIcon size={16} weight="duotone" aria-hidden />
              {t.detail.back}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
