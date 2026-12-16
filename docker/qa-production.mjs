// Starts the production stack (compose.yaml) apart from any other, then checks it as a visitor and as an
// attacker would: the pages and their headers, the API, the rights of the API in PostgreSQL, the secrets.
// Same entry point locally and in CI: `node docker/qa-production.mjs` from the root of the repository.
// `--no-build` reuses the image already built; `--keep` leaves the stack running, on http://localhost:8090.
// In GitHub Actions, it also publishes the results as a step output, read by the CI job.
import { failure, publish, runCheck, runCommand } from '../scripts/checks.mjs'

// Its own project and port: it never touches the stack you use, nor its database.
const PROJECT = 'pokedex-qa'
const URL = 'http://localhost:8090'
process.env.PORT = '8090'

const build = !process.argv.includes('--no-build')
const keep = process.argv.includes('--keep')

const compose = (...args) =>
  runCommand('docker', ['compose', '--file=compose.yaml', `--project-name=${PROJECT}`, ...args])

const start = await runCheck('Stack start', 'Docker Compose', startStack)
const others = start.passed
  ? await Promise.all([
      runCheck('Web app', 'Apache', checkWebApp),
      runCheck('API', 'Symfony', checkApi),
      runCheck('Database role', 'PostgreSQL', checkDatabaseRole),
      runCheck('Secrets', 'Docker volume', checkSecrets),
    ])
  : []
if (!keep) {
  await compose('down', '--volumes')
}
await publish('Production', [start, ...others])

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

// Every address of the app is its page, with the headers that keep scripts of other sites out.
async function checkWebApp() {
  const page = await get('/en/pokemon/pikachu')
  if (!(await page.text()).includes('id="root"')) {
    throw failure('GET /en/pokemon/pikachu did not return the app.')
  }
  expectHeader(page, 'content-security-policy', "frame-ancestors 'none'")
  expectHeader(page, 'x-content-type-options', 'nosniff')
  expectHeader(page, 'cache-control', 'no-cache')

  const missing = await fetch(`${URL}/assets/missing.js`)
  if (missing.status !== 404) {
    throw failure(
      `GET /assets/missing.js answered ${missing.status}, not 404: the app would load HTML as a script.`,
    )
  }

  return 'pages, headers and 404: ok'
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

// The API reads the Pokédex and writes the accounts; it can neither change the Pokédex nor the schema.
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
  const [read, write, schema] = await Promise.all([
    sql('SELECT count(*) FROM species'),
    sql('DELETE FROM species'),
    sql('CREATE TABLE intruder (id INT)'),
  ])
  if (!read.passed) {
    throw failure(read.output)
  }
  for (const [what, result] of [
    ['DELETE FROM species', write],
    ['CREATE TABLE', schema],
  ]) {
    if (result.passed || !result.output.includes('permission denied')) {
      throw failure(`The role of the API may run ${what}:\n${result.output}`)
    }
  }

  return 'reads, writes only the accounts'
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

  return 'root only'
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
