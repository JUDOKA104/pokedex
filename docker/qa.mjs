// Starts the Docker stack, then checks that every service answers: the API, its database, and the web app.
// Then it runs the journeys of a visitor in a real browser (apps/web/e2e), on four screen sizes, with axe.
// Same entry point locally and in CI: `node docker/qa.mjs` from the root of the repository.
// `--no-build` reuses the images already built (in CI, from the build cache).
// In GitHub Actions, it also publishes the results as a step output, read by the CI job.
import {
  failure,
  lastLines,
  plural,
  publish,
  runCheck,
  runCommand,
  runScript,
} from '../scripts/checks.mjs'

const API_URL = 'http://localhost:8080'
// The port of the web app comes from .env (PORT): read from the stack once it is up.
let WEB_URL = 'http://localhost:5173'

const build = !process.argv.includes('--no-build')

// The stack must be up before the other checks, which then run in parallel. The journeys need every service.
const start = await runCheck('Stack start', 'Docker Compose', startStack)
const services = start.passed
  ? await Promise.all([
      runCheck('API', 'Apache, Symfony', checkApi),
      runCheck('Database', 'PostgreSQL, Doctrine', checkDatabase),
      runCheck('Web app', 'Vite', checkWebApp),
    ])
  : []
const journeys =
  start.passed && services.every((result) => result.passed)
    ? [await runCheck('Browser journeys', 'Playwright, axe', checkJourneys)]
    : []
await publish('Stack', [start, ...services, ...journeys])

async function startStack() {
  const up = await runCommand('docker', [
    'compose',
    '--progress=quiet',
    'up',
    '--detach',
    '--wait',
    build ? '--build' : '--no-build',
  ])
  if (!up.started) {
    throw failure(`${up.output} Install Docker, then start it.`)
  }
  if (!up.passed) {
    const logs = await runCommand('docker', ['compose', 'logs', '--no-color', '--tail=40'])
    throw failure(`${up.output}\n${logs.output}`)
  }

  const services = await runCommand('docker', ['compose', 'ps', '--services', '--status=running'])
  const port = await runCommand('docker', ['compose', 'port', 'web', '5173'])
  const published = /:(\d+)\s*$/.exec(port.output)?.[1]
  if (published) {
    WEB_URL = published === '80' ? 'http://localhost' : `http://localhost:${published}`
    process.env.E2E_BASE_URL = WEB_URL
  }

  return `${plural(services.output.trim().split('\n').length, 'service')} healthy`
}

async function checkApi() {
  const body = await fetchText(`${API_URL}/api/health`)
  if (JSON.parse(body).status !== 'ok') {
    throw failure(`GET /api/health answered: ${body}`)
  }

  return 'GET /api/health: ok'
}

// The API reaches PostgreSQL, and the migrations it played on start match the entities.
async function checkDatabase() {
  const symfony = (...args) =>
    runCommand('docker', ['compose', 'exec', '-T', 'api', 'php', 'bin/console', ...args])
  const [query, schema] = await Promise.all([
    symfony('dbal:run-sql', 'SELECT version()'),
    symfony('doctrine:schema:validate', '--no-ansi'),
  ])
  const version = /PostgreSQL [\d.]+/.exec(query.output)?.[0]
  if (!query.passed || !version) {
    throw failure(query.output)
  }
  if (!schema.passed) {
    throw failure(schema.output)
  }

  return `${version}, schema in sync`
}

async function checkWebApp() {
  const page = await fetchText(`${WEB_URL}/`)
  if (!page.includes('id="root"')) {
    throw failure(`GET / did not return the app:\n${page}`)
  }

  // The browser only talks to Vite, which forwards /api to the API.
  const health = await fetchText(`${WEB_URL}/api/health`)
  if (JSON.parse(health).status !== 'ok') {
    throw failure(`GET /api/health through Vite answered: ${health}`)
  }

  return 'page and /api proxy: ok'
}

// What a visitor does, in Chromium: an empty Pokédex (a fresh clone, the CI) is first imported from PokéAPI.
async function checkJourneys() {
  const symfony = (...args) =>
    runCommand('docker', ['compose', 'exec', '-T', 'api', 'php', 'bin/console', ...args])
  const pokedex = await symfony('pokeapi:import', '--if-empty', '--no-interaction')
  if (!pokedex.passed) {
    throw failure(lastLines(pokedex.output, 20))
  }
  // The journeys create an account: the limit of five an hour would stop a developer who runs them again.
  await symfony('cache:pool:clear', 'cache.limits')

  const run = await runScript('e2e', 'apps/web')
  if (!run.passed) {
    throw failure(
      `${lastLines(run.output, 60)}\nFirst run? Install the browser, in apps/web: npx playwright install chromium`,
    )
  }

  return /(\d+) passed/.exec(run.output)?.[0] ?? 'passed'
}

async function fetchText(url) {
  const response = await fetch(url).catch((error) => {
    throw failure(`GET ${url} failed: ${error.cause?.message ?? error.message}`)
  })
  const body = await response.text()
  if (!response.ok) {
    throw failure(`GET ${url} answered ${response.status}:\n${body}`)
  }

  return body
}
