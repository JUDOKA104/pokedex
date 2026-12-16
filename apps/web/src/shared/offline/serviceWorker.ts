/**
 * Puts the service worker in place (public/sw.js), in the built app only: the Pokédex seen stays readable
 * without network. It then lists what this first visit already loaded, which it did not see.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) {
    return
  }

  window.addEventListener('load', () => {
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      .then((registration) => {
        const loaded = performance
          .getEntriesByType('resource')
          .map((entry) => entry.name)
          .filter((name) => new URL(name).origin === window.location.origin)
        registration.active?.postMessage({ warm: [window.location.href, ...loaded] })
      })
      .catch(() => undefined)
  })
}
