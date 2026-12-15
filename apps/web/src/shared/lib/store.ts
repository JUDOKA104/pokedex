import { useSyncExternalStore } from 'react'

export interface Store<T> {
  get: () => T
  set: (next: T | ((current: T) => T)) => void
  subscribe: (listener: () => void) => () => void
}

/**
 * A value shared by the whole app, kept in the browser when it allows it (private browsing may not).
 * `parse` checks what was saved: a value written by an older version of the app is dropped.
 */
export function createPersistedStore<T>(
  key: string,
  fallback: () => T,
  parse: (saved: unknown) => T | null,
): Store<T> {
  let value = read(key, parse) ?? fallback()
  const listeners = new Set<() => void>()

  return {
    get: () => value,
    set(next) {
      const resolved = typeof next === 'function' ? (next as (current: T) => T)(value) : next
      if (Object.is(resolved, value)) {
        return
      }
      value = resolved
      write(key, value)
      listeners.forEach((listener) => listener())
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export function useStore<T>(store: Store<T>): T {
  return useSyncExternalStore(store.subscribe, store.get, store.get)
}

function read<T>(key: string, parse: (saved: unknown) => T | null): T | null {
  try {
    const saved = localStorage.getItem(key)
    return saved === null ? null : parse(JSON.parse(saved))
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Storage full or refused: the value stays for this visit.
  }
}
