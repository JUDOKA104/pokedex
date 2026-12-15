import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import sharp from 'sharp'
import { createVariantCache, fileName, prune } from './files.mjs'
import { createLimiter, mapLimit } from './pool.mjs'
import { processSources } from './pipeline.mjs'

let dir
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'media-pipeline-'))
})
after(() => rm(dir, { recursive: true, force: true }))

const artwork = await sharp({
  create: { width: 300, height: 300, channels: 4, background: '#3a6' },
})
  .png()
  .toBuffer()
const sources = {
  'https://raw.githubusercontent.com/a.png': artwork,
  'https://raw.githubusercontent.com/a.ogg': Buffer.from('OggS rest of the sound'),
  'https://raw.githubusercontent.com/broken.ogg': Buffer.from('<html>'),
}

test('makes every variant of each source, and the manifest the API records', async () => {
  const outDir = join(dir, 'run')
  const converted = []
  const cache = createVariantCache(join(dir, 'cache'))
  const options = {
    outDir,
    jobs: 1,
    downloads: 3,
    download: async (url) => sources[url] ?? null,
    cache: {
      get: cache.get,
      set: async (key, made) => {
        converted.push(key)
        await cache.set(key, made)
      },
    },
  }
  const list = [
    { url: 'https://raw.githubusercontent.com/a.png', kind: 'artwork', name: 'bulbasaur-artwork' },
    { url: 'https://raw.githubusercontent.com/a.ogg', kind: 'cry', name: 'bulbasaur-cry' },
    { url: 'https://raw.githubusercontent.com/gone.png', kind: 'sprite', name: 'bulbasaur-pixel' },
    { url: 'https://raw.githubusercontent.com/broken.ogg', kind: 'cry', name: 'ivysaur-cry' },
  ]

  const result = await processSources(list, options)

  assert.deepEqual(
    result.manifest.files.map(({ variant, width, height }) => [variant, width, height]),
    [
      ['full', 300, 300],
      ['thumb', 256, 256],
      ['full', null, null],
    ],
  )
  assert.match(
    result.manifest.files[0].path,
    /^\/media\/bulbasaur-artwork\.full\.[0-9a-f]{10}\.avif$/,
  )
  assert.match(result.manifest.files[2].path, /^\/media\/bulbasaur-cry\.full\.[0-9a-f]{10}\.ogg$/)
  assert.deepEqual(result.missing, ['https://raw.githubusercontent.com/gone.png'])
  assert.deepEqual(result.failed, [
    {
      url: 'https://raw.githubusercontent.com/broken.ogg',
      reason: 'not an Ogg, WAV or MP3 file',
    },
  ])
  assert.deepEqual([result.stats.artwork.sources, result.stats.cry.failed], [1, 1])
  assert.equal((await readdir(outDir)).length, 3)

  // A new run makes nothing again: every variant comes from the cache.
  converted.length = 0
  const again = await processSources(list, options)
  assert.deepEqual(converted, [])
  assert.deepEqual(again.manifest, result.manifest)
})

test('refuses a source the API would not list', async () => {
  await assert.rejects(
    processSources(
      [{ url: 'https://raw.githubusercontent.com/a.png', kind: 'video', name: 'a' }],
      {},
    ),
    /Not a media source/,
  )
})

test('names a file after its source, variant and content', () => {
  const name = fileName('pikachu-artwork', 'thumb', 'avif', Buffer.from('content'))

  assert.match(name, /^pikachu-artwork\.thumb\.[0-9a-f]{10}\.avif$/)
  assert.equal(fileName('pikachu-artwork', 'thumb', 'avif', Buffer.from('content')), name)
  assert.notEqual(fileName('pikachu-artwork', 'thumb', 'avif', Buffer.from('other')), name)
  assert.throws(
    () => fileName('../pikachu', 'thumb', 'avif', Buffer.from('')),
    /not a valid file name/,
  )
})

test('deletes the files a run did not make', async () => {
  const outDir = join(dir, 'prune')
  await mkdir(outDir)
  await writeFile(join(outDir, 'kept.avif'), '')
  await writeFile(join(outDir, 'old.avif'), '')

  assert.equal(await prune(outDir, new Set(['kept.avif'])), 1)
  assert.deepEqual(await readdir(outDir), ['kept.avif'])
})

test('runs a limited number of tasks at once, and keeps the order of the results', async () => {
  let running = 0
  let most = 0

  const results = await mapLimit([30, 10, 20, 0], 2, async (delay, index) => {
    running += 1
    most = Math.max(most, running)
    await new Promise((resolve) => setTimeout(resolve, delay))
    running -= 1
    return index
  })

  assert.deepEqual(results, [0, 1, 2, 3])
  assert.equal(most, 2)
})

test('never runs more calls than its limit, even as calls end and others begin', async () => {
  const limit = createLimiter(2)
  let running = 0
  let most = 0
  const call = (delay) =>
    limit(async () => {
      running += 1
      most = Math.max(most, running)
      await new Promise((resolve) => setTimeout(resolve, delay))
      running -= 1
      return delay
    })

  const first = [call(20), call(5), call(10)]
  await first[1]
  const results = await Promise.all([...first, call(0), call(15)])

  assert.deepEqual(results, [20, 5, 10, 0, 15])
  assert.equal(most, 2)
})

test('makes the variants of the same content once, even for two sources at the same time', async () => {
  let made = 0
  const cache = createVariantCache(join(dir, 'shared'))
  const sameImage = (name) => ({
    url: `https://raw.githubusercontent.com/${name}.png`,
    kind: 'artwork',
    name,
  })

  const result = await processSources([sameImage('a'), sameImage('b')], {
    outDir: join(dir, 'shared-out'),
    jobs: 2,
    download: async () => artwork,
    cache: {
      get: cache.get,
      set: async (key, variant) => {
        made += 1
        await cache.set(key, variant)
      },
    },
  })

  assert.equal(made, 2)
  assert.equal(result.manifest.files.length, 4)
})
