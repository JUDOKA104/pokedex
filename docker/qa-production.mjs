// Starts the production stack (compose.yaml) apart from any other, then checks it as a visitor and as an
// attacker would: the pages and their headers, the API, the rights of the API in PostgreSQL, the secrets.
// Then come the journeys of a visitor in a real browser (apps/web/e2e) and the Lighthouse scores.
// Same entry point locally and in CI: `node docker/qa-production.mjs` from the root of the repository.
// `--no-build` reuses the image already built; `--keep` leaves the stack running, on http://localhost:8090.
// In GitHub Actions, it also publishes the results as a step output, read by the CI job.
import { request } from 'node:http'
import { failure, lastLines, publish, runCheck, runCommand, runScript } from '../scripts/checks.mjs'

// Its own project and port: it never touches the stack you use, nor its database.
const PROJECT = 'pokedex-qa'
const URL = 'http://localhost:8090'
process.env.PORT = '8090'
// Read by Playwright (apps/web/playwright.config.ts): the journeys visit this stack, not the dev one.
process.env.E2E_BASE_URL = URL

const build = !process.argv.includes('--no-build')
const keep = process.argv.includes('--keep')

const compose = (...args) =>
  runCommand('docker', ['compose', '--file=compose.yaml', `--project-name=${PROJECT}`, ...args])

const start = await runCheck('Stack start', 'Docker Compose', startStack)
const others = start.passed
  ? await Promise.all([
      runCheck('Web app', 'Apache', checkWebApp),
      runCheck('API', 'Symfony', checkApi),
      runCheck('Attacks', 'Apache, Symfony', checkAttacks),
      runCheck('Database role', 'PostgreSQL', checkDatabaseRole),
      runCheck('Secrets', 'Docker volume', checkSecrets),
    ])
  : []
// In a browser, one after the other: Lighthouse measures speed, which the journeys would slow down.
const browser = start.passed
  ? [
      await runCheck('Browser journeys', 'Playwright, axe', checkJourneys),
      await runCheck('Lighthouse', 'Lighthouse', checkLighthouse),
    ]
  : []
if (!keep) {
  await compose('down', '--volumes')
}
await publish('Production', [start, ...others, ...browser])

async function startStack() {
  // The first start fills the Pokédex: from the archive of the image, or else from PokéAPI.
  const up = await compose(
    '--progress=quiet',
    'up',
    '--detach',
    '--wait',
    '--wait-timeout=300',
    build ? '--build' : '--no-build',
  )
  if (!up.started) {
    throw failure(`${up.output} Install Docker, then start it.`)
  }
  if (!up.passed) {
    const logs = await compose('logs', '--no-color', '--tail=40')
    throw failure(`${up.output}\n${logs.output}`)
  }

  return `${URL}, healthy`
}

// Every address of the app is its page, with its title and the headers that keep scripts of other sites out.
async function checkWebApp() {
  const page = await get('/en/pokemon/pikachu')
  const html = await page.text()
  if (!html.includes('id="root"') || !html.includes('<title>Pikachu · Pokédex</title>')) {
    throw failure(`GET /en/pokemon/pikachu did not return the page of Pikachu:\n${html}`)
  }
  expectHeader(page, 'content-security-policy', "frame-ancestors 'none'")
  expectHeader(page, 'x-content-type-options', 'nosniff')
  expectHeader(page, 'cache-control', 'no-cache')

  for (const [path, status] of [
    ['/fr/nowhere', 404],
    ['/assets/missing.js', 404],
    ['/index.html', 403],
    ['/sitemap.xml', 200],
  ]) {
    const response = await fetch(`${URL}${path}`)
    if (response.status !== status) {
      throw failure(`GET ${path} answered ${response.status}, not ${status}.`)
    }
  }

  return 'pages, headers, sitemap and 404: ok'
}

// The same journeys as on the dev stack, through the security policy and the pages served by Symfony.
async function checkJourneys() {
  const run = await runScript('e2e', 'apps/web')
  if (!run.passed) {
    throw failure(lastLines(run.output, 60))
  }

  return /(\d+) passed/.exec(run.output)?.[0] ?? 'passed'
}

// Performance, accessibility, good practices and SEO, under the thresholds of apps/web/scripts/lighthouse.ts.
async function checkLighthouse() {
  const run = await runScript(`lighthouse -- ${URL}`, 'apps/web')
  if (!run.passed) {
    throw failure(lastLines(run.output, 60))
  }

  return run.output.trim().split('\n').join('; ')
}

async function checkApi() {
  const health = await (await get('/api/health')).json()
  if (health.status !== 'ok') {
    throw failure(`GET /api/health answered ${JSON.stringify(health)}`)
  }

  const pokedex = await get('/api/pokedex')
  expectHeader(pokedex, 'content-security-policy', "default-src 'none'")
  const { pokemon } = await pokedex.json()
  if (!(pokemon?.length > 1000)) {
    throw failure(
      `GET /api/pokedex has ${pokemon?.length ?? 0} Pokémon: the first start did not fill the Pokédex.`,
    )
  }

  return `${pokemon.length} Pokémon`
}

// What an attacker would try first, each answered as it must be.
async function checkAttacks() {
  const attacks = [
    // A Host of its choice must not end up in the links of a page (cache poisoning, phishing).
    async () => {
      const page = await send('GET', '/en/pokemon/pikachu', { Host: 'attacker.example' })
      if (page.body.includes('attacker.example')) {
        throw failure('A page took its links from the Host header of the request.')
      }
    },
    // Written in another way, an address of the API keeps the headers of the API.
    async () => {
      const health = await send('GET', '/%61pi/health')
      expectRaw(health, 'content-security-policy', "default-src 'none'")
      expectRaw(health, 'x-robots-tag', 'noindex')
    },
    // A form of another site, even to an encoded address, cannot write (CSRF).
    async () => {
      const forged = await send('POST', '/%61pi/auth/register', {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Sec-Fetch-Site': 'cross-site',
        Origin: 'https://attacker.example',
        body: 'email=attacker%40example.test&password=Correct-Horse-Battery-9',
      })
      expectStatus(forged, 403)
    },
    // A body larger than any request of the site is refused before PHP reads it.
    async () => {
      const huge = await send('POST', '/api/auth/login', {
        'Content-Type': 'application/json',
        body: JSON.stringify({ email: 'a@example.test', password: 'x'.repeat(100_000) }),
      })
      expectStatus(huge, 413)
    },
    // TRACE would echo the request, cookies included; hidden files stay hidden.
    async () => expectStatus(await send('TRACE', '/'), 405),
    async () => expectStatus(await send('GET', '/.env'), 403),
    async () => expectStatus(await send('GET', '/.env.local.php'), 403),
    // The files Apache serves itself carry the headers too.
    async () => {
      const icon = await send('GET', '/icon-512.png')
      expectStatus(icon, 200)
      expectRaw(icon, 'content-security-policy', "frame-ancestors 'none'")
      expectRaw(icon, 'x-content-type-options', 'nosniff')
    },
    // Where to report a flaw (RFC 9116).
    async () => {
      const contact = await send('GET', '/.well-known/security.txt')
      expectStatus(contact, 200)
      if (!contact.body.includes('Contact: ')) {
        throw failure('/.well-known/security.txt gives no contact.')
      }
    },
  ]
  await Promise.all(attacks.map((attack) => attack()))

  return `${attacks.length} attacks refused`
}

// A raw request: fetch() would not send a Host of our choice, nor an address left encoded.
function send(method, path, { body, ...headers } = {}) {
  return new Promise((resolve, reject) => {
    const sent = request(`${URL}${path}`, { method, headers }, (response) => {
      let text = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => (text += chunk))
      response.on('end', () =>
        resolve({ path, status: response.statusCode, headers: response.headers, body: text }),
      )
    })
    sent.on('error', (error) => reject(failure(`${method} ${path} failed: ${error.message}`)))
    sent.end(body)
  })
}

function expectStatus(response, status) {
  if (response.status !== status) {
    throw failure(
      `${response.path} answered ${response.status}, not ${status}:\n${response.body.slice(0, 500)}`,
    )
  }
}

function expectRaw(response, name, expected) {
  const value = String(response.headers[name] ?? '')
  if (!value.includes(expected)) {
    throw failure(`${response.path}: the ${name} header is "${value}", without "${expected}".`)
  }
}

// The API reads the Pokédex and writes the accounts; it can neither change the Pokédex nor the schema.
// The owner, which runs the migrations, is no superuser either.
async function checkDatabaseRole() {
  const sql = (query) =>
    compose(
      'exec',
      '-T',
      'database',
      'psql',
      '--username=pokedex_app',
      '--dbname=pokedex',
      '--tuples-only',
      '--command',
      query,
    )
  const [read, write, schema, journal, superusers] = await Promise.all([
    sql('SELECT count(*) FROM species'),
    sql('DELETE FROM species'),
    sql('CREATE TABLE intruder (id INT)'),
    sql('DELETE FROM admin_action'),
    sql("SELECT string_agg(rolname, ',' ORDER BY rolname) FROM pg_roles WHERE rolsuper"),
  ])
  if (superusers.output.trim() !== 'postgres') {
    throw failure(`Superusers of the database: ${superusers.output.trim()}, not postgres alone.`)
  }
  // Over the network, even from the container itself, the superuser is refused before any password.
  const remote = await compose(
    'exec',
    '-T',
    'database',
    'psql',
    '--host=127.0.0.1',
    '--username=postgres',
    '--no-password',
    '--command=SELECT 1',
  )
  if (remote.passed || !remote.output.includes('rejects connection')) {
    throw failure(`The superuser may connect over the network:\n${remote.output}`)
  }
  if (!read.passed) {
    throw failure(read.output)
  }
  for (const [what, result] of [
    ['DELETE FROM species', write],
    ['CREATE TABLE', schema],
    ['DELETE FROM admin_action (the journal of the administration)', journal],
  ]) {
    if (result.passed || !result.output.includes('permission denied')) {
      throw failure(`The role of the API may run ${what}:\n${result.output}`)
    }
  }

  // The console of the image (an administrator is named with it) reaches the database as the API.
  const console = await compose(
    'run',
    '--rm',
    '--no-deps',
    'app',
    'console',
    'app:user:admin',
    'nobody@example.invalid',
  )
  if (console.passed || !console.output.includes('No account uses nobody@example.invalid')) {
    throw failure(`The console of the image does not reach the database:\n${console.output}`)
  }

  return 'reads, writes only the accounts, journal append-only; owner without superuser; console ok'
}

// PHP runs as www-data, which cannot read the password of the owner of the database.
async function checkSecrets() {
  const read = await compose(
    'exec',
    '-T',
    '--user=www-data',
    'app',
    'cat',
    '/run/secrets/pokedex/database-owner',
  )
  if (read.passed || !read.output.includes('Permission denied')) {
    throw failure(`www-data can read the password of the owner of the database:\n${read.output}`)
  }

  // The password of the superuser is out of reach of the app, even of its root.
  const files = await compose('exec', '-T', 'app', 'find', '/run/secrets')
  if (!files.passed || files.output.includes('admin')) {
    throw failure(`The app sees the password of the superuser of the database:\n${files.output}`)
  }

  // Once the database is created, PostgreSQL runs without the password of the owner in its environment.
  const environment = await compose(
    'exec',
    '-T',
    '--user=postgres',
    'database',
    'cat',
    '/proc/1/environ',
  )
  if (!environment.passed || environment.output.includes('POKEDEX_OWNER_PASSWORD')) {
    throw failure('PostgreSQL keeps the password of the owner in its environment.')
  }

  return 'root only; superuser out of reach of the app'
}

async function get(path) {
  const response = await fetch(`${URL}${path}`).catch((error) => {
    throw failure(`GET ${path} failed: ${error.cause?.message ?? error.message}`)
  })
  if (!response.ok) {
    throw failure(`GET ${path} answered ${response.status}:\n${await response.text()}`)
  }

  return response
}

function expectHeader(response, name, expected) {
  const value = response.headers.get(name) ?? ''
  if (!value.includes(expected)) {
    throw failure(`${response.url}: the ${name} header is "${value}", without "${expected}".`)
  }
}
