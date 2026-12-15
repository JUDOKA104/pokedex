import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { after, before, test } from 'node:test'
import { createDownloader } from './download.mjs'

// A local server: /ok answers, /missing does not exist, /busy fails twice before answering.
const requests = []
const server = createServer((request, response) => {
  requests.push(request.url)
  const busy = request.url === '/busy' && requests.filter((url) => url === '/busy').length <= 2
  if (request.url === '/missing') {
    response.writeHead(404).end()
  } else if (busy) {
    response.writeHead(503).end()
  } else if (request.url === '/forbidden') {
    response.writeHead(403).end()
  } else {
    response.end(`content of ${request.url}`)
  }
})
let origin
let cacheDir

before(async () => {
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  origin = `http://127.0.0.1:${server.address().port}`
  cacheDir = await mkdtemp(join(tmpdir(), 'media-download-'))
})

after(async () => {
  server.close()
  await rm(cacheDir, { recursive: true, force: true })
})

const downloader = () =>
  createDownloader({ cacheDir, backoff: 1, allowedOrigins: new Set([origin]) })

test('downloads a source once, then reads it from the cache', async () => {
  const { download, fetched } = downloader()

  assert.equal((await download(`${origin}/ok`)).toString(), 'content of /ok')
  assert.equal((await download(`${origin}/ok`)).toString(), 'content of /ok')
  // Another run reads the cache on disk.
  assert.equal((await downloader().download(`${origin}/ok`)).toString(), 'content of /ok')

  assert.equal(fetched(), 1)
  assert.equal(requests.filter((url) => url === '/ok').length, 1)
})

test('tries a busy server again, and says a missing source is missing', async () => {
  const { download } = downloader()

  assert.equal((await download(`${origin}/busy`)).toString(), 'content of /busy')
  assert.equal(await download(`${origin}/missing`), null)
  await assert.rejects(download(`${origin}/forbidden`), /HTTP 403/)
})

test('fetches nothing outside the allowed origins', async () => {
  const { download } = createDownloader({ cacheDir })

  await assert.rejects(download('https://example.com/image.png'), /not an allowed origin/)
  await assert.rejects(download(`${origin}/ok`.replace('http:', 'https:')), /not an allowed origin/)
})
