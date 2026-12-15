import { MagnifyingGlassIcon } from '@phosphor-icons/react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { stillSprite, displayStore } from '@/features/pokedex/display'
import { usePokedex } from '@/features/pokedex/pokedex'
import { search } from '@/features/pokedex/search'
import { FormBadge } from '@/features/pokedex/ui/FormBadge'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { dexNumber } from '@/shared/lib/text'
import { setPaletteOpen, usePaletteOpen } from './palette'
import './palette.css'

const LIMIT = 8

/** Any Pokémon in two keystrokes, from any page: a native dialog, so focus and Escape behave. */
export function CommandPalette() {
  const open = usePaletteOpen()
  const dialog = useRef<HTMLDialogElement>(null)

  useEffect(() => {
    const element = dialog.current
    if (!element) return
    if (open && !element.open) element.showModal()
    if (!open && element.open) element.close()
  }, [open])

  return (
    <dialog
      ref={dialog}
      className="palette"
      onClose={() => setPaletteOpen(false)}
      onClick={(event) => event.target === dialog.current && setPaletteOpen(false)}
    >
      {open && <PaletteContent />}
    </dialog>
  )
}

function PaletteContent() {
  const { t, locale, path } = useI18n()
  const pokedex = usePokedex()
  const navigate = useNavigate()
  const { shiny } = useStore(displayStore)
  const [query, setQuery] = useState('')
  const [selected, setSelected] = useState(0)
  const results = useMemo(
    () =>
      query.trim() === ''
        ? []
        : search(
            pokedex,
            { query, types: [], generation: null, sort: 'number' },
            true,
            locale,
          ).slice(0, LIMIT),
    [locale, pokedex, query],
  )

  const go = (index: number) => {
    const entry = results[index]
    if (entry) {
      setPaletteOpen(false)
      navigate(path(`/pokemon/${entry.slug}`))
    }
  }

  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setSelected((index) => (index + step + results.length) % Math.max(results.length, 1))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      go(selected)
    }
  }

  return (
    <>
      <h2 className="sr-only" id="palette-title">
        {t.palette.title}
      </h2>
      <div className="palette-search">
        <MagnifyingGlassIcon size={20} weight="bold" aria-hidden />
        <input
          // A dialog opened to type in: the field takes the focus at once.
          // oxlint-disable-next-line jsx-a11y/no-autofocus
          autoFocus
          type="search"
          role="combobox"
          aria-expanded={results.length > 0}
          aria-controls="palette-results"
          aria-activedescendant={results[selected] ? `palette-${results[selected].id}` : undefined}
          aria-labelledby="palette-title"
          autoComplete="off"
          spellCheck={false}
          placeholder={t.list.searchPlaceholder}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setSelected(0)
          }}
          onKeyDown={keys}
        />
      </div>
      {query.trim() !== '' && results.length === 0 && (
        <p className="palette-none">{t.palette.none}</p>
      )}
      <ul id="palette-results" role="listbox" aria-labelledby="palette-title">
        {results.map((entry, index) => {
          const picture = stillSprite(entry, shiny)
          return (
            <li
              key={entry.id}
              id={`palette-${entry.id}`}
              role="option"
              aria-selected={index === selected}
            >
              <Link
                to={path(`/pokemon/${entry.slug}`)}
                tabIndex={-1}
                onClick={() => setPaletteOpen(false)}
                onPointerMove={() => setSelected(index)}
              >
                {picture ? (
                  <img src={picture} alt="" width={48} height={48} />
                ) : (
                  <span className="palette-blank" />
                )}
                <span className="palette-number">N° {dexNumber(entry.species)}</span>
                <b>{entry.names[locale]}</b>
                <FormBadge kind={entry.kind} />
              </Link>
            </li>
          )
        })}
      </ul>
      <p className="palette-hint">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> {t.palette.navigate}
        </span>
        <span>
          <kbd>{t.palette.enter}</kbd> {t.palette.open}
        </span>
        <span>
          <kbd>{t.palette.escape}</kbd> {t.palette.close}
        </span>
      </p>
    </>
  )
}
