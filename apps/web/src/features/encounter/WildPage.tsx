import { ArrowRightIcon, FlagIcon, LightbulbIcon, SpeakerHighIcon } from '@phosphor-icons/react'
import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { usePokedex } from '@/features/pokedex/pokedex'
import { loadDetails } from '@/features/pokemon/details'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { playSound } from '@/shared/lib/sound'
import { useStore } from '@/shared/lib/store'
import { roman } from '@/shared/lib/text'
import { Select } from '@/shared/ui/Select'
import { EncounterHead } from './EncounterHead'
import { drawWild, judge, outline, recordStreak, TRIES, wildRecords } from './wild'
import './encounter.css'

/** How a round ended: named, or shown after the last try (or when the visitor gave up). */
type Outcome = 'won' | 'lost' | null

export function WildPage() {
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const records = useStore(wildRecords)
  const [generation, setGeneration] = useState<number | null>(null)
  const [answer, setAnswer] = useState<PokemonSummary | null>(() =>
    drawWild(poolOf(pokedex.species, null), null, Math.random),
  )
  const [typed, setTyped] = useState('')
  const [misses, setMisses] = useState<string[]>([])
  const [feedback, setFeedback] = useState('')
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [hints, setHints] = useState(0)
  const [streak, setStreak] = useState(0)
  const [cry, setCry] = useState<{ id: number; url: string | null } | null>(null)
  const next = useRef<HTMLButtonElement>(null)
  const field = useRef<HTMLInputElement>(null)
  const selectId = useId()
  const inputId = useId()
  const triesId = useId()
  const key = generation === null ? 'all' : String(generation)

  const draw = (previous: PokemonSummary | null, from: number | null = generation) => {
    setAnswer(drawWild(poolOf(pokedex.species, from), previous, Math.random))
    setTyped('')
    setMisses([])
    setFeedback('')
    setOutcome(null)
    setHints(0)
  }

  // The cry is on the page of the form: asked with each Pokémon, played only when asked.
  useEffect(() => {
    if (!answer) return
    let current = true
    const id = answer.id
    loadDetails(id, locale)
      .then((details) => current && setCry({ id, url: details.cries.latest }))
      .catch(() => undefined)
    return () => {
      current = false
    }
  }, [answer, locale])

  // The round over, the focus goes to what comes next.
  useEffect(() => {
    if (outcome) next.current?.focus()
  }, [outcome])

  const finish = (won: boolean) => {
    setOutcome(won ? 'won' : 'lost')
    setFeedback('')
    if (won) {
      recordStreak(key, streak + 1)
      setStreak(streak + 1)
    } else {
      setStreak(0)
    }
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (!answer || outcome) return
    const verdict = judge(answer, typed)
    if (verdict === 'empty') {
      setFeedback(t.wild.empty)
      return
    }
    if (verdict === 'right') {
      finish(true)
      return
    }
    const left = TRIES - misses.length - 1
    setMisses([...misses, typed.trim()])
    setTyped('')
    if (left === 0) {
      finish(false)
    } else {
      setFeedback(verdict === 'close' ? t.wild.close(left) : t.wild.wrongTry(left))
    }
  }

  const name = answer?.names[locale] ?? ''
  const cryUrl = cry !== null && cry.id === answer?.id ? cry.url : null
  const typeNames = answer?.types
    .map((type) => pokedex.typeBySlug.get(type)?.names[locale] ?? type)
    .join(', ')

  return (
    <div className="container encounter-page">
      <EncounterHead title={t.wild.title} intro={t.wild.intro} />
      <div className="wild-bar">
        <Select
          id={selectId}
          label={t.wild.generation}
          value={generation ?? ''}
          onChange={(event) => {
            const chosen = event.target.value === '' ? null : Number(event.target.value)
            setGeneration(chosen)
            setStreak(0)
            draw(null, chosen)
          }}
        >
          <option value="">
            {t.wild.generation} : {t.wild.allGenerations}
          </option>
          {pokedex.generations.map((value) => (
            <option key={value} value={value}>
              {t.wild.generation} {roman(value)}
            </option>
          ))}
        </Select>
        <dl className="wild-score">
          <div>
            <dt>{t.wild.streak}</dt>
            <dd>{streak}</dd>
          </div>
          <div>
            <dt>{t.wild.best}</dt>
            <dd>{records[key] ?? 0}</dd>
          </div>
        </dl>
      </div>

      {!answer ? (
        <p className="empty">{t.wild.tooFew}</p>
      ) : (
        <section className="panel wild-stage" aria-labelledby="wild-question">
          <div className="wild-picture">
            <img
              key={answer.id}
              src={answer.sprite!}
              alt={outcome ? name : t.wild.mystery}
              className={outcome ? 'revealed' : undefined}
              width={240}
              height={240}
              draggable={false}
            />
          </div>
          <div className="wild-tools">
            <button
              type="button"
              className="btn small"
              disabled={!cryUrl}
              onClick={() => cryUrl && playSound(cryUrl)}
            >
              <SpeakerHighIcon size={18} weight="duotone" aria-hidden />
              {t.wild.cry}
            </button>
            <button
              type="button"
              className="btn small"
              disabled={hints >= 3 || outcome !== null}
              onClick={() => setHints((shown) => shown + 1)}
            >
              <LightbulbIcon size={18} weight="duotone" aria-hidden />
              {t.wild.hint}
            </button>
          </div>
          {hints > 0 && (
            <ul className="wild-hints">
              <li>{t.wild.hintType(typeNames ?? '')}</li>
              {hints > 1 && <li>{t.wild.hintGeneration(roman(answer.generation))}</li>}
              {hints > 2 && (
                <li
                  className="wild-outline"
                  aria-label={t.wild.hintOutline(name.charAt(0), name.length)}
                >
                  {outline(name)}
                </li>
              )}
            </ul>
          )}

          {/* Once the round is over the verdict says the name: the question stays for screen readers only. */}
          <h2 id="wild-question" className={outcome ? 'sr-only' : undefined}>
            {t.wild.question}
          </h2>
          {outcome === null && (
            <form className="wild-form" onSubmit={submit} noValidate>
              <label htmlFor={inputId} className="sr-only">
                {t.wild.nameLabel}
              </label>
              <input
                ref={field}
                id={inputId}
                type="text"
                value={typed}
                onChange={(event) => setTyped(event.target.value)}
                placeholder={t.wild.placeholder}
                aria-describedby={triesId}
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={40}
              />
              <button type="submit" className="btn solid">
                {t.wild.submit}
              </button>
            </form>
          )}
          <div id={triesId} className="wild-tries">
            {outcome === null && <span>{t.wild.tries(TRIES - misses.length)}</span>}
            {misses.length > 0 && (
              <ul className="wild-misses" aria-label={t.wild.misses}>
                {misses.map((miss, index) => (
                  <li key={index}>
                    <s>{miss}</s>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <p className={`wild-verdict${outcome ? ` ${outcome}` : ''}`} role="status">
            {outcome === 'won'
              ? t.wild.right(name)
              : outcome === 'lost'
                ? t.wild.wrong(name)
                : feedback}
          </p>

          {outcome === null ? (
            <button type="button" className="btn small wild-give-up" onClick={() => finish(false)}>
              <FlagIcon size={16} weight="bold" aria-hidden />
              {t.wild.giveUp}
            </button>
          ) : (
            <div className="wild-next">
              <button ref={next} type="button" className="btn solid" onClick={() => draw(answer)}>
                {t.wild.next}
                <ArrowRightIcon size={18} weight="bold" aria-hidden />
              </button>
              <Link to={path(`/pokemon/${answer.slug}`)} className="btn">
                {t.wild.open}
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  )
}

/** The species that can be drawn: with a picture, of the chosen generation if any. */
function poolOf(species: PokemonSummary[], generation: number | null): PokemonSummary[] {
  return species.filter(
    (entry) => entry.sprite !== null && (generation === null || entry.generation === generation),
  )
}
