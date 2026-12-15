// The steps of media/build.mjs: list the sources, make the files, record them, then report.
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { symfonyConsole } from './console.mjs'
import { createDownloader } from './download.mjs'
import { createVariantCache, prune } from './files.mjs'
import { processSources } from './pipeline.mjs'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const OUT_DIR = join(ROOT, 'apps/api/public/media')
const CACHE_DIR = join(ROOT, '.cache/media')

// Returns the exit code: 1 when a source could not be processed.
export async function run({ sources: sourcesFile, register, jobs, downloads }) {
  const startedAt = performance.now()
  const sources = JSON.parse(
    sourcesFile
      ? await readFile(sourcesFile, 'utf8')
      : await symfonyConsole(['media:sources'], { cwd: ROOT }),
  )
  console.log(
    `Media pipeline: ${sources.length} sources, ${downloads} downloads and ${jobs} conversions at a time.`,
  )

  const downloader = createDownloader({ cacheDir: CACHE_DIR })
  const result = await processSources(sources, {
    outDir: OUT_DIR,
    download: downloader.download,
    cache: createVariantCache(CACHE_DIR),
    jobs,
    downloads,
    onProgress: progress(),
  })

  const manifest = JSON.stringify(result.manifest)
  await mkdir(CACHE_DIR, { recursive: true })
  await writeFile(join(CACHE_DIR, 'manifest.json'), manifest)
  report(result, {
    downloaded: downloader.fetched(),
    seconds: (performance.now() - startedAt) / 1000,
  })
  if (result.manifest.files.length === 0) {
    console.log('No file made: nothing recorded, nor deleted.')

    return 1
  }

  // The old files are deleted only once the database points to the new ones: the API never serves
  // an address that no longer exists.
  if (register) {
    console.log(
      (await symfonyConsole(['media:register', '-'], { cwd: ROOT, input: manifest })).trim(),
    )
    const kept = new Set(result.manifest.files.map((file) => file.path.slice('/media/'.length)))
    console.log(`${await prune(OUT_DIR, kept)} files of an earlier run deleted.`)
  } else {
    console.log('Not recorded (--no-register): the files of earlier runs are kept.')
  }

  return result.failed.length > 0 ? 1 : 0
}

// Prints a line every 10 %: readable in a terminal and in the log of CI alike.
function progress() {
  let shown = 0

  return (done, total) => {
    const step = Math.floor((done / total) * 10)
    if (step > shown) {
      shown = step
      console.log(`  ${String(step * 10).padStart(3)} %  ${done}/${total}`)
    }
  }
}

function report({ manifest, missing, failed, stats }, { downloaded, seconds }) {
  console.log('')
  console.log('  kind       sources  missing   failed       source       served')
  for (const [kind, s] of Object.entries(stats)) {
    console.log(
      `  ${kind.padEnd(9)} ${String(s.sources).padStart(8)} ${String(s.missing).padStart(8)} ${String(s.failed).padStart(8)} ${megabytes(s.sourceBytes)} ${megabytes(s.servedBytes)}`,
    )
  }
  console.log('')
  console.log(
    `${manifest.files.length} files made, ${downloaded} sources downloaded, in ${seconds.toFixed(1)} s.`,
  )
  if (missing.length > 0) {
    console.log(
      `Missing at PokéAPI (404), served from their source address: ${missing.slice(0, 5).join(', ')}${missing.length > 5 ? '…' : ''}`,
    )
  }
  for (const { url, reason } of failed) {
    console.error(`Failed: ${url}: ${reason}`)
  }
}

function megabytes(bytes) {
  return `${(bytes / 1e6).toFixed(1).padStart(9)} MB`
}
