import { MagnifyingGlassIcon, XIcon } from '@phosphor-icons/react'
import { useEffect, useRef, type FormEvent } from 'react'
import { useI18n } from '@/shared/i18n/i18n'
import { useMediaQuery } from '@/shared/lib/useMediaQuery'

interface Props {
  value: string
  onChange: (value: string) => void
  onSubmit: () => void
}

/** The search of the list. "/" puts the cursor in it from anywhere on the page. */
export function SearchField({ value, onChange, onSubmit }: Props) {
  const { t } = useI18n()
  // The full example does not fit a phone: a short one, rather than a cut one.
  const narrow = useMediaQuery('(max-width: 600px)')
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      const typing = (event.target as Element | null)?.closest(
        'input, textarea, select, [contenteditable]',
      )
      if (event.key === '/' && !typing && !event.ctrlKey && !event.metaKey) {
        event.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    document.addEventListener('keydown', focus)
    return () => document.removeEventListener('keydown', focus)
  }, [])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    onSubmit()
  }

  return (
    <form className="search" role="search" onSubmit={submit}>
      <label htmlFor="pokedex-search" className="sr-only">
        {t.list.searchLabel}
      </label>
      <MagnifyingGlassIcon className="search-icon" size={20} weight="bold" aria-hidden />
      <input
        ref={input}
        id="pokedex-search"
        type="search"
        autoComplete="off"
        spellCheck={false}
        enterKeyHint="search"
        placeholder={narrow ? t.list.searchPlaceholderShort : t.list.searchPlaceholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value === '' ? (
        <kbd aria-hidden>/</kbd>
      ) : (
        <button
          type="button"
          className="icon-btn search-clear"
          aria-label={t.list.clearSearch}
          onClick={() => {
            onChange('')
            input.current?.focus()
          }}
        >
          <XIcon size={20} weight="bold" aria-hidden />
        </button>
      )}
    </form>
  )
}
