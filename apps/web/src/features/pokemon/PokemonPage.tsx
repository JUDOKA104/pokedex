import {
  CaretRightIcon,
  CheckIcon,
  PlusIcon,
  RulerIcon,
  ScalesIcon,
  TargetIcon,
} from '@phosphor-icons/react'
import { useEffect, type CSSProperties } from 'react'
import { Link, useLoaderData } from 'react-router'
import { displayStore } from '@/features/pokedex/display'
import { typeColor } from '@/features/pokedex/typeColors'
import { FormBadge } from '@/features/pokedex/ui/FormBadge'
import { TypeBadges } from '@/features/pokedex/ui/TypeBadges'
import { useTeam } from '@/features/team/useTeam'
import { formatNumber, useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { dexNumber } from '@/shared/lib/text'
import { AbilitiesPanel } from './AbilitiesPanel'
import { CryButtons } from './CryButtons'
import { EvolutionPanel } from './EvolutionPanel'
import { FormsRail } from './FormsRail'
import type { PokemonData } from './loader'
import { MatchupPanel } from './MatchupPanel'
import { MovesPanel } from './moves/MovesPanel'
import { Neighbours } from './Neighbours'
import { ProfilePanel } from './ProfilePanel'
import { Stage } from './Stage'
import { StatsPanel } from './StatsPanel'
import './pokemon.css'

export function PokemonPage() {
  const { entry, details } = useLoaderData<PokemonData>()
  const { t, locale, path } = useI18n()
  const { shiny } = useStore(displayStore)
  const team = useTeam()
  const inTeam = team.has(entry.id)
  const [first, second] = details.types
  const name = entry.names[locale]
  // PokéAPI gives every Gigantamax form 1,000 kg, a placeholder: the games show no weight, and a minimum height.
  const gigantamax = details.kind === 'gigantamax'

  useEffect(() => {
    document.title = `${name} · Pokédex`
  }, [name])

  return (
    <article
      style={
        {
          '--tc': typeColor(first ?? 'normal'),
          '--tc2': typeColor(second ?? first ?? 'normal'),
        } as CSSProperties
      }
    >
      <div className="detail-hero">
        <div className="container">
          <div className="crumbs">
            <nav aria-label={t.detail.breadcrumb}>
              <ol>
                <li>
                  <Link to={path('/')}>{t.nav.pokedex}</Link>
                </li>
                <CaretRightIcon size={14} aria-hidden />
                <li aria-current="page">{name}</li>
              </ol>
            </nav>
            <Neighbours previous={details.previous} next={details.next} shiny={shiny} />
          </div>
          <div className="detail-top">
            <div className="detail-info">
              <p className="kicker">
                <span>N° {dexNumber(details.species)}</span>
                {details.genus && <span>· {details.genus}</span>}
                <FormBadge kind={details.kind} />
                {details.battleOnly && <span className="badge">{t.detail.battleOnly}</span>}
              </p>
              <h1 className="detail-name" style={{ '--len': details.name.length } as CSSProperties}>
                {details.name}
              </h1>
              <TypeBadges types={details.types} size="large" />
              {details.description && <p className="detail-description">{details.description}</p>}
              <div className="detail-actions">
                <button
                  type="button"
                  className={`btn${inTeam ? '' : ' solid'}`}
                  aria-pressed={inTeam}
                  onClick={() => team.toggle(entry)}
                >
                  {inTeam ? (
                    <CheckIcon size={20} weight="bold" aria-hidden />
                  ) : (
                    <PlusIcon size={20} weight="bold" aria-hidden />
                  )}
                  {inTeam ? t.detail.inTeam : t.detail.addToTeam}
                </button>
                <CryButtons cries={details.cries} />
              </div>
              <dl className="facts">
                <div>
                  <dt>
                    <RulerIcon size={16} weight="duotone" aria-hidden />
                    {t.detail.height}
                  </dt>
                  <dd>
                    {gigantamax
                      ? t.detail.heightAtLeast(formatNumber(details.height / 10, locale))
                      : `${formatNumber(details.height / 10, locale)} m`}
                  </dd>
                </div>
                <div>
                  <dt>
                    <ScalesIcon size={16} weight="duotone" aria-hidden />
                    {t.detail.weight}
                  </dt>
                  <dd>
                    {gigantamax
                      ? t.detail.unknownWeight
                      : `${formatNumber(details.weight / 10, locale)} kg`}
                  </dd>
                </div>
                {details.captureRate !== null && (
                  <div>
                    <dt>
                      <TargetIcon size={16} weight="duotone" aria-hidden />
                      {t.detail.captureRate}
                    </dt>
                    <dd>{details.captureRate}</dd>
                  </div>
                )}
              </dl>
            </div>
            <Stage key={details.id} details={details} />
          </div>
          <FormsRail forms={details.forms} current={details.id} shiny={shiny} />
        </div>
      </div>
      <div className="container detail-sections">
        <div className="columns">
          <StatsPanel details={details} />
          <MatchupPanel types={details.types} />
        </div>
        <EvolutionPanel details={details} entry={entry} shiny={shiny} />
        <div className="columns">
          <AbilitiesPanel abilities={details.abilities} />
          <ProfilePanel details={details} />
        </div>
        <MovesPanel key={details.id} details={details} />
      </div>
    </article>
  )
}
