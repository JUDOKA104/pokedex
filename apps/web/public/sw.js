/*
 * The service worker of the Pokédex: what was seen stays readable without network (the pages, the build,
 * the images and the public answers of the API). Nothing of an account is ever kept here: the session, the
 * teams and every write are `private` or `no-store` answers, or not GET, and they wait for the network.
 */
/** To change with the rules below: the caches of the old rules are then deleted. */
const VERSION = 1
const PAGES = `pokedex-pages-v${VERSION}`
const BUILD = `pokedex-build-v${VERSION}`
const MEDIA = `pokedex-media-v${VERSION}`
const API = `pokedex-api-v${VERSION}`
/** How many answers each cache keeps, the oldest leaving first. */
const LIMITS = { [PAGES]: 40, [BUILD]: 200, [MEDIA]: 400, [API]: 400 }

self.addEventListener('install', () => self.skipWaiting())

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const kept = Object.keys(LIMITS)
      const names = await caches.keys()
      await Promise.all(
        names
          .filter((name) => name.startsWith('pokedex-') && !kept.includes(name))
          .map((name) => caches.delete(name)),
      )
      await self.clients.claim()
    })(),
  )
})

self.addEventListener('fetch', (event) => {
  const cache = cacheOf(event.request)
  if (cache === null) {
    return
  }
  if (cache === PAGES) {
    event.respondWith(page(event.request))
  } else if (cache === API) {
    event.respondWith(networkFirst(event.request, API))
  } else {
    event.respondWith(cacheFirst(event.request, cache))
  }
})

/** The page lists what it loaded before this worker was there: the same rules sort them. */
self.addEventListener('message', (event) => {
  if (event.origin !== '' && event.origin !== self.location.origin) {
    return
  }
  const urls = Array.isArray(event.data?.warm) ? event.data.warm.slice(0, 200) : []
  event.waitUntil(Promise.all(urls.map(warm)))
})

/** The cache an address belongs to; null for what goes straight to the network. */
function cacheOf(request) {
  const url = new URL(request.url)
  // A range (a cry being played) answers in parts, which a cache cannot keep.
  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    request.headers.has('range')
  ) {
    return null
  }
  if (request.mode === 'navigate') {
    return PAGES
  }
  if (url.pathname.startsWith('/assets/')) {
    return BUILD
  }
  // The cries stay online: the pictures are what makes a page readable.
  if (url.pathname.startsWith('/media/') && !/\.(wav|ogg|mp3)$/.test(url.pathname)) {
    return MEDIA
  }
  if (url.pathname.startsWith('/api/')) {
    return API
  }

  return null
}

/** Only a whole answer of this site that may be kept: never one marked no-store, nor a private one of the API. */
function storable(response, cache) {
  // A redirected answer cannot stand for a page: the browser would refuse it.
  if (response.status !== 200 || response.type !== 'basic' || response.redirected) {
    return false
  }
  const control = response.headers.get('Cache-Control') ?? ''
  if (/no-store/i.test(control)) {
    return false
  }
  // A private page (account, team, a shared team's link, a duel's address) keeps not even its address.
  if (cache === PAGES) {
    return !/noindex/i.test(response.headers.get('X-Robots-Tag') ?? '')
  }

  return cache !== API || /\bpublic\b/i.test(control)
}

async function keep(cache, request, response) {
  if (!storable(response, cache)) {
    return
  }
  const opened = await caches.open(cache)
  // A page is kept by its path alone: its query (a comparison, a filter) is not stored.
  const url = new URL(request.url)
  await opened.put(cache === PAGES ? `${url.origin}${url.pathname}` : request, response)
  const keys = await opened.keys()
  await Promise.all(
    keys.slice(0, Math.max(0, keys.length - LIMITS[cache])).map((key) => opened.delete(key)),
  )
}

/** A page: the network first, so that an update shows at once; offline, the copy kept, or any page of the same language. */
async function page(request) {
  try {
    const response = await fetch(request)
    void keep(PAGES, request, response.clone()).catch(() => undefined)
    return response
  } catch (error) {
    const cache = await caches.open(PAGES)
    const same = await cache.match(request, { ignoreSearch: true })
    if (same) {
      return same
    }
    // The web app draws every page from the same document: another page of the language opens this one.
    const locale = new URL(request.url).pathname.split('/')[1]
    const keys = await cache.keys()
    const other = keys.find((key) => new URL(key.url).pathname.split('/')[1] === locale) ?? keys[0]
    if (other) {
      return cache.match(other)
    }
    throw error
  }
}

/** The API: the network first, its last answer offline. */
async function networkFirst(request, cache) {
  try {
    const response = await fetch(request)
    void keep(cache, request, response.clone()).catch(() => undefined)
    return response
  } catch (error) {
    const kept = await caches.match(request, { cacheName: cache })
    if (kept) {
      return kept
    }
    throw error
  }
}

/** The build and the media change address with their content: a copy kept is always right. */
async function cacheFirst(request, cache) {
  const kept = await caches.match(request, { cacheName: cache })
  if (kept) {
    return kept
  }
  const response = await fetch(request)
  void keep(cache, request, response.clone()).catch(() => undefined)
  return response
}

async function warm(address) {
  try {
    const url = new URL(address, self.location.origin)
    const isPage = !/^\/(api|assets|media)\//.test(url.pathname) && !/\.\w+$/.test(url.pathname)
    const request = new Request(url, isPage ? { headers: { Accept: 'text/html' } } : {})
    const cache = isPage && url.origin === self.location.origin ? PAGES : cacheOf(request)
    if (cache === null || (await caches.match(request, { cacheName: cache }))) {
      return
    }
    await keep(cache, request, await fetch(request))
  } catch {
    // Offline or refused: it will be kept at the next visit.
  }
}
