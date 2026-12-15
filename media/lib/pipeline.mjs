// Makes the files of the site from the sources of PokéAPI, and the manifest the API records them from.
import { convert } from './convert.mjs'
import { fileName, hash, writeOnce } from './files.mjs'
import { createLimiter, mapLimit } from './pool.mjs'
import { KINDS, PROFILES } from './profiles.mjs'

// Part of every cache key: raising it makes every variant again, such as after an update of sharp.
const PIPELINE_VERSION = 2

// sources: [{ url, kind, name }], as `bin/console media:sources` lists them.
// Many sources download at once (`downloads`), waiting on the network; their conversions, which keep a
// processor busy, run `jobs` at a time. Both overlap: the network never waits for the processors.
// Returns { manifest: { files }, missing, failed, stats }: stats by kind, in bytes.
export async function processSources(
  sources,
  { outDir, download, cache, jobs, downloads = jobs, onProgress = () => {} },
) {
  sources.forEach(validate)
  const converting = createLimiter(jobs)
  const variants = sharedVariants(cache)
  const files = []
  const missing = []
  const failed = []
  const stats = Object.fromEntries(
    KINDS.map((kind) => [
      kind,
      { sources: 0, missing: 0, failed: 0, sourceBytes: 0, servedBytes: 0 },
    ]),
  )
  let done = 0

  await mapLimit(sources, Math.max(jobs, downloads), async (source) => {
    const kind = stats[source.kind]
    kind.sources += 1
    try {
      const input = await download(source.url)
      if (input) {
        kind.sourceBytes += input.length
        const made = await converting(() => makeVariants(source, input, { outDir, variants }))
        for (const file of made) {
          kind.servedBytes += file.bytes
          files.push(file.entry)
        }
      } else {
        kind.missing += 1
        missing.push(source.url)
      }
    } catch (error) {
      kind.failed += 1
      failed.push({ url: source.url, reason: error.message })
    }
    done += 1
    onProgress(done, sources.length)
  })

  files.sort((a, b) => a.path.localeCompare(b.path))

  return { manifest: { files }, missing: missing.sort(), failed, stats }
}

async function makeVariants(source, input, { outDir, variants }) {
  const sourceHash = hash(input)
  const made = []
  for (const recipe of PROFILES[source.kind]) {
    const key = hash(`${PIPELINE_VERSION}|${sourceHash}|${JSON.stringify(recipe)}`)
    const variant = await variants(key, () => convert(input, recipe))
    const name = fileName(source.name, recipe.variant, variant.extension, variant.data)
    await writeOnce(outDir, name, variant.data)
    made.push({
      bytes: variant.data.length,
      entry: {
        source: source.url,
        variant: recipe.variant,
        path: `/media/${name}`,
        width: variant.width,
        height: variant.height,
      },
    })
  }

  return made
}

// Returns variants(key, make): the variant from the cache, or made then cached. Some sources have the same
// content (2 % of those of PokéAPI): one made while another is making it waits for it, instead of making it
// again and writing the same cache entry at the same time.
function sharedVariants(cache) {
  const making = new Map()

  return (key, make) => {
    if (!making.has(key)) {
      const variant = (async () => {
        const cached = await cache.get(key)
        if (cached) {
          return cached
        }
        const made = await make()
        await cache.set(key, made)

        return made
      })()
      making.set(key, variant)
      // Forgotten once made: the cache has it, and the run does not keep every file in memory.
      variant.finally(() => making.delete(key)).catch(() => {})
    }

    return making.get(key)
  }
}

function validate(source) {
  const valid =
    typeof source?.url === 'string' &&
    KINDS.includes(source.kind) &&
    typeof source.name === 'string'
  if (!valid) {
    throw new Error(`Not a media source: ${JSON.stringify(source)}`)
  }
}
