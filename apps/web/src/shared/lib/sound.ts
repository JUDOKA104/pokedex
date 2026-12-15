import { useSyncExternalStore } from 'react'

/* One sound at a time: a new cry stops the previous one. */

let audio: HTMLAudioElement | null = null
let playing: string | null = null
const listeners = new Set<() => void>()

function setPlaying(src: string | null): void {
  playing = src
  listeners.forEach((listener) => listener())
}

export function playSound(src: string): void {
  audio?.pause()
  audio = new Audio(src)
  audio.volume = 0.6
  const current = audio
  current.addEventListener('ended', () => audio === current && setPlaying(null))
  setPlaying(src)
  current.play().catch(() => audio === current && setPlaying(null))
}

/** The sound playing now: its button shows it. */
export function usePlayingSound(): string | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => playing,
  )
}
