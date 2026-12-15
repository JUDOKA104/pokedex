// Makes the images and cries the site serves itself, from those of PokéAPI: AVIF illustrations in two
// sizes, lossless WebP sprites; animated GIFs and cries as they are. Then records them in the API.
// Same entry point locally and in CI: `node media/build.mjs` from the root of the repository, with the
// Docker stack started and the Pokédex imported.
//
// Sources and made files are cached in .cache/media: a new run only downloads and converts what changed.
// The files go to apps/api/public/media, which Apache serves at /media/, with a cache of a year.
//
//   --sources <file>  read the sources from a file, instead of `bin/console media:sources`
//   --no-register     do not record the files in the API (the manifest stays in .cache/media)
//   --jobs <n>        conversions at once (default: the number of processors)
//   --downloads <n>   downloads at once (default: 48)
import { availableParallelism } from 'node:os'
import { parseArgs } from 'node:util'

// sharp converts on the thread pool of libuv: one thread per processor. Set before its first task.
process.env.UV_THREADPOOL_SIZE ??= String(availableParallelism())

const { values: options } = parseArgs({
  options: {
    sources: { type: 'string' },
    'no-register': { type: 'boolean', default: false },
    jobs: { type: 'string', default: String(availableParallelism()) },
    downloads: { type: 'string', default: '48' },
  },
})

const { run } = await import('./lib/run.mjs')
process.exitCode = await run({
  sources: options.sources,
  register: !options['no-register'],
  jobs: Math.max(1, Number(options.jobs) || 1),
  downloads: Math.max(1, Number(options.downloads) || 1),
})
