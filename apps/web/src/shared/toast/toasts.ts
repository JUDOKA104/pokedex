import { useSyncExternalStore } from 'react'

export interface Toast {
  id: number
  message: string
  image?: string | null
  tone?: 'default' | 'warning'
  action?: { label: string; to: string }
}

const DURATION = 4000

let current: Toast | null = null
let nextId = 1
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function emit(): void {
  listeners.forEach((listener) => listener())
}

/** Shows a short message at the bottom of the screen; a new one replaces the previous one. */
export function showToast(toast: Omit<Toast, 'id'>): void {
  current = { ...toast, id: nextId++ }
  clearTimeout(timer)
  timer = setTimeout(dismissToast, DURATION)
  emit()
}

export function dismissToast(): void {
  clearTimeout(timer)
  current = null
  emit()
}

/** Keeps the message while the pointer or the focus is on it: time to read it, or to click its link. */
export function holdToast(held: boolean): void {
  clearTimeout(timer)
  if (!held && current !== null) {
    timer = setTimeout(dismissToast, DURATION / 2)
  }
}

export function useToast(): Toast | null {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    () => current,
  )
}
