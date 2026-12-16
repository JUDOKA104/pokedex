import {
  ArrowsLeftRightIcon,
  ArrowSquareOutIcon,
  CheckIcon,
  LinkIcon,
  MagnifyingGlassIcon,
  PlusIcon,
  SpeakerHighIcon,
} from '@phosphor-icons/react'
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useNavigate } from 'react-router'
import { compareStore, toggleComparison } from '@/features/compare/compare'
import { loadDetails } from '@/features/pokemon/details'
import type { PokemonSummary } from '@/shared/api/types'
import { useI18n } from '@/shared/i18n/i18n'
import { useStore } from '@/shared/lib/store'
import { playSound } from '@/shared/lib/sound'
import { dexNumber } from '@/shared/lib/text'
import { showToast } from '@/shared/toast/toasts'
import { stillSprite } from '../display'

interface Props {
  entry: PokemonSummary
  x: number
  y: number
  shiny: boolean
  inTeam: boolean
  onToggleTeam: (entry: PokemonSummary) => void
  onClose: () => void
}

/** The actions of a card, at the pointer: a menu that the keyboard drives too (arrows, Enter, Esc). */
export function CardMenu({ entry, x, y, shiny, inTeam, onToggleTeam, onClose }: Props) {
  const { t, locale, path } = useI18n()
  const navigate = useNavigate()
  const menu = useRef<HTMLDivElement>(null)
  const [position, setPosition] = useState({ left: x, top: y })
  const page = path(`/pokemon/${entry.slug}`)
  const picture = stillSprite(entry, shiny)
  const compared = useStore(compareStore).includes(entry.id)

  // Inside the window, whatever the place of the click. Its size without the opening animation (which
  // scales it down), against the window without its scroll bar.
  useLayoutEffect(() => {
    const element = menu.current
    if (element) {
      const { clientWidth, clientHeight } = document.documentElement
      setPosition({
        left: Math.max(8, Math.min(x, clientWidth - element.offsetWidth - 8)),
        top: Math.max(8, Math.min(y, clientHeight - element.offsetHeight - 8)),
      })
    }
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
  }, [x, y])

  useEffect(() => {
    const close = (event: Event) => {
      if (!(event.target instanceof Node && menu.current?.contains(event.target))) onClose()
    }
    window.addEventListener('pointerdown', close)
    window.addEventListener('scroll', onClose, { passive: true })
    window.addEventListener('resize', onClose)
    return () => {
      window.removeEventListener('pointerdown', close)
      window.removeEventListener('scroll', onClose)
      window.removeEventListener('resize', onClose)
    }
  }, [onClose])

  const run = (action: () => void) => () => {
    onClose()
    action()
  }

  const items = [
    {
      label: inTeam ? t.card.removeFromTeam : t.card.addToTeam,
      icon: inTeam ? CheckIcon : PlusIcon,
      action: () => onToggleTeam(entry),
    },
    {
      label: compared ? t.card.uncompare : t.card.compare,
      icon: ArrowsLeftRightIcon,
      action: () => toggleComparison(entry),
    },
    { label: t.card.open, icon: MagnifyingGlassIcon, action: () => navigate(page) },
    {
      label: t.card.openInNewTab,
      icon: ArrowSquareOutIcon,
      action: () => window.open(page, '_blank', 'noopener'),
    },
    {
      label: t.detail.cry,
      icon: SpeakerHighIcon,
      action: () => {
        loadDetails(entry.id, locale)
          .then((details) => details.cries.latest && playSound(details.cries.latest))
          .catch(() => undefined)
      },
    },
    {
      label: t.card.copyLink,
      icon: LinkIcon,
      action: () => {
        navigator.clipboard
          .writeText(new URL(page, window.location.origin).href)
          .then(() => showToast({ message: t.card.linkCopied, image: picture }))
          .catch(() => undefined)
      },
    },
  ]

  const moveFocus = (event: KeyboardEvent<HTMLDivElement>) => {
    const buttons = [
      ...(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? []),
    ]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = {
      ArrowDown: (index + 1) % buttons.length,
      ArrowUp: (index - 1 + buttons.length) % buttons.length,
      Home: 0,
      End: buttons.length - 1,
    }[event.key]
    if (next !== undefined) {
      event.preventDefault()
      buttons[next]?.focus()
    } else if (event.key === 'Escape' || event.key === 'Tab') {
      event.preventDefault()
      onClose()
    }
  }

  return (
    <div
      ref={menu}
      className="card-menu"
      role="menu"
      aria-label={t.card.actions(entry.names[locale])}
      style={position}
      onKeyDown={moveFocus}
      onContextMenu={(event) => event.preventDefault()}
    >
      <div className="card-menu-head" aria-hidden>
        {picture && <img src={picture} alt="" width={40} height={40} />}
        <span>
          <small>N° {dexNumber(entry.species)}</small>
          <b>{entry.names[locale]}</b>
        </span>
      </div>
      {items.map(({ label, icon: Icon, action }) => (
        <button key={label} type="button" role="menuitem" onClick={run(action)}>
          <Icon size={18} weight="duotone" aria-hidden />
          {label}
        </button>
      ))}
    </div>
  )
}
