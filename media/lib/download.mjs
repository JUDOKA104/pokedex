// Downloads the sources, once: each one is kept in the cache, under a hash of its address.
// Transient failures (network, 429, 5xx) are tried again, waiting longer each time.
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

// The sources of PokéAPI are all there: the pipeline fetches nothing else.
const ALLOWED_ORIGINS = new Set(['https://raw.githubusercontent.com'])

export function createDownloader({
  cacheDir,
  attempts = 5,
  timeout = 30_000,
  backoff = 1000,
  allowedOrigins = ALLOWED_ORIGINS,
}) {
  const dir = join(cacheDir, 'sources')
  let fetched = 0

  // Returns the content of the source, or null when it does not exist (404).
  async function download(url) {
    if (!allowedOrigins.has(new URL(url).origin)) {
      throw new Error(`${url}: not an allowed origin`)
    }

    const file = join(dir, createHash('sha256').update(url).digest('hex'))
    const cached = await readFile(file).catch(() => null)
    if (cached) {
      return cached
    }

    const data = await fetchWithRetries(url)
    if (data) {
      await mkdir(dir, { recursive: true })
      // Written aside then renamed: an interrupted run leaves no truncated file in the cache.
      await writeFile(`${file}.part`, data)
      await rename(`${file}.part`, file)
      fetched += 1
    }

    return data
  }

  async function fetchWithRetries(url) {
    for (let attempt = 1; ; attempt += 1) {
      const result = await fetchOnce(url)
      if (!result.retry) {
        return result.data
      }
      if (attempt >= attempts) {
        throw new Error(`${url}: ${result.reason}, after ${attempts} attempts`)
      }
      const wait = Math.max(backoff * 2 ** (attempt - 1), result.retryAfter ?? 0)
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }

  // Returns { data } (null for a 404), or { retry, reason, retryAfter } for a failure worth trying again.
  async function fetchOnce(url) {
    let response
    try {
      response = await fetch(url, { signal: AbortSignal.timeout(timeout) })
    } catch (error) {
      return { retry: true, reason: error.message }
    }
    if (response.ok) {
      return { data: Buffer.from(await response.arrayBuffer()) }
    }
    if (response.status === 404) {
      return { data: null }
    }
    if (response.status === 429 || response.status >= 500) {
      const retryAfter = Number(response.headers.get('retry-after'))
      return {
        retry: true,
        reason: `HTTP ${response.status}`,
        retryAfter: retryAfter > 0 ? retryAfter * 1000 : 0,
      }
    }
    throw new Error(`${url}: HTTP ${response.status}`)
  }

  return { download, fetched: () => fetched }
}
