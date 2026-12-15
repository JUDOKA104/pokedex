// Starts the Docker stack, then checks that every service answers: the API, its database, and the web app.
// Same entry point locally and in CI: `node docker/qa.mjs` from the root of the repository.
// `--no-build` reuses the images already built (in CI, from the build cache).
// In GitHub Actions, it also publishes the results as a step output, read by the CI job.
import { failure, plural, publish, runCheck, runCommand } from '../scripts/checks.mjs'

const API_URL = 'http://localhost:8080'
const WEB_URL = 'http://localhost:5173'

const build = !process.argv.includes('--no-build')

// The stack must be up before the other checks, which then run in parallel.
const start = await runCheck('Stack start', 'Docker Compose', startStack)
const others = start.passed
  ? await Promise.all([
      runCheck('API', 'Apache, Symfony', checkApi),
      runCheck('Database', 'PostgreSQL, Doctrine', checkDatabase),
      runCheck('Web app', 'Vite', checkWebApp),
    ])
  : []
await publish('Stack', [start, ...others])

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
