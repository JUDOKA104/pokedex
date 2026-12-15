import { PencilSimpleIcon } from '@phosphor-icons/react'
import { useState, type FormEvent } from 'react'
import { useI18n } from '@/shared/i18n/i18n'

interface Props {
  name: string
  onRename: (name: string) => void
}

/** The name of a team of the account, renamed in place. */
export function TeamName({ name, onRename }: Props) {
  const { t } = useI18n()
  const [editing, setEditing] = useState<string | null>(null)

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const next = editing?.trim() ?? ''
    if (next !== '' && next !== name) onRename(next)
    setEditing(null)
  }

  if (editing === null) {
    return (
      <div className="team-name">
        <h1>{name}</h1>
        <button
          type="button"
          className="icon-btn"
          aria-label={t.team.rename}
          title={t.team.rename}
          onClick={() => setEditing(name)}
        >
          <PencilSimpleIcon size={20} weight="duotone" aria-hidden />
        </button>
      </div>
    )
  }

  return (
    <form className="team-name" onSubmit={submit}>
      <label htmlFor="team-name" className="sr-only">
        {t.team.nameLabel}
      </label>
      <input
        id="team-name"
        // The field replaces the title the visitor just asked to change.
        // oxlint-disable-next-line jsx-a11y/no-autofocus
        autoFocus
        maxLength={40}
        value={editing}
        onChange={(event) => setEditing(event.target.value)}
        onBlur={submit}
        onKeyDown={(event) => event.key === 'Escape' && setEditing(null)}
      />
    </form>
  )
}
