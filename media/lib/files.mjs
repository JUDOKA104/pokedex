// The files the site serves: named after their source and their content, so that a new content is a new
// address, which browsers and CDNs can keep for a year (Cache-Control: immutable).
import { createHash } from 'node:crypto'
import { mkdir, readdir, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const HASH_LENGTH = 10

// "pikachu-artwork", "thumb", "avif", <content> → "pikachu-artwork.thumb.3f9a1c2b0d.avif"
export function fileName(name, variant, extension, data) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(name)) {
    throw new Error(`"${name}" is not a valid file name`)
  }

  return `${name}.${variant}.${hash(data).slice(0, HASH_LENGTH)}.${extension}`
}

export function hash(data) {
  return createHash('sha256').update(data).digest('hex')
}

// Writes a file of the site, unless it is already there: its name says its content.
export async function writeOnce(dir, name, data) {
  const file = join(dir, name)
  const existing = await stat(file).catch(() => null)
  if (existing?.size !== data.length) {
    await mkdir(dir, { recursive: true })
    await writeFile(file, data)
  }
}

// Deletes the files of earlier runs that this one did not make. Returns how many.
export async function prune(dir, kept) {
  const names = await readdir(dir).catch(() => [])
  const stale = names.filter((name) => !kept.has(name))
  await Promise.all(stale.map((name) => rm(join(dir, name), { force: true })))

  return stale.length
}

// A cache of made variants, under a key of their source and recipe: a new run only makes what changed.
export function createVariantCache(cacheDir) {
  const dir = join(cacheDir, 'variants')

  return {
    async get(key) {
      const [data, meta] = await Promise.all([
        readFile(join(dir, key)).catch(() => null),
        readFile(join(dir, `${key}.json`), 'utf8').catch(() => null),
      ])

      return data && meta ? { data, ...JSON.parse(meta) } : null
    },
    async set(key, { data, extension, width, height }) {
      await mkdir(dir, { recursive: true })
      await writeFile(join(dir, key), data)
      await writeFile(join(dir, `${key}.json`), JSON.stringify({ extension, width, height }))
    },
  }
}
