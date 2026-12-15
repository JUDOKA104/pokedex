// Starts the Docker stack, then checks that every service answers: the API, its database, and the web app.
// Same entry point locally and in CI: `node docker/qa.mjs` from the root of the repository.
// `--no-build` reuses the images already built (in CI, from the build cache).
// In GitHub Actions, it also publishes the results as a step output, read by the CI job.
import { spawn } from 'node:child_process'
import { appendFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import { stripVTControlCharacters } from 'node:util'

const API_URL = 'http://localhost:8080'
const WEB_URL = 'http://localhost:5173'
const OUTPUT_LINES = 80

const build = !process.argv.includes('--no-build')

// The stack must be up before the other checks, which then run in parallel.
const start = await run('Stack start', 'Docker Compose', startStack)
const others = start.passed
  ? await Promise.all([
      run('API', 'Apache, Symfony', checkApi),
      run('Database', 'PostgreSQL, Doctrine', checkDatabase),
      run('Web app', 'Vite', checkWebApp),
    ])
  : []
const results = [start, ...others]
const failed = results.filter((result) => !result.passed).map((result) => result.name)

console.log(failed.length === 0 ? '\nEvery check passed.' : `\nFailed: ${failed.join(', ')}.`)

if (process.env.GITHUB_OUTPUT) {
  await appendFile(
    process.env.GITHUB_OUTPUT,
    `report=${JSON.stringify({ app: 'Stack', checks: results })}\n`,
  )
}

process.exitCode = failed.length === 0 ? 0 : 1

// Runs one check, then prints its report as soon as it ends.
// A check returns its details, or throws an Error whose `output` explains the failure.
async function run(name, tool, check) {
  const startedAt = performance.now()
  let passed = true
  let details = ''
  let output = ''
  try {
    details = await check()
  } catch (error) {
    passed = false
    output = error.output ?? error.message
  }

  const result = {
    name,
    tool,
    passed,
    seconds: Math.round((performance.now() - startedAt) / 100) / 10,
    details,
    output: lastLines(output, OUTPUT_LINES),
  }

  const suffix = details ? `, ${details}` : ''
  console.log(`\n${passed ? '[PASS]' : '[FAIL]'} ${name} (${result.seconds.toFixed(1)}s)${suffix}`)
  if (!passed) {
    console.log(output)
  }

  return result
}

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
    throw failure(up.output)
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

async function checkDatabase() {
  const query = await runCommand('docker', [
    'compose',
    'exec',
    '-T',
    'api',
    'php',
    'bin/console',
    'dbal:run-sql',
    'SELECT version()',
  ])
  const version = /PostgreSQL [\d.]+/.exec(query.output)?.[0]
  if (!query.passed || !version) {
    throw failure(query.output)
  }

  return version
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

function runCommand(command, args) {
  return new Promise((resolve) => {
    const child = spawn(command, args)
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk.toString()))
    child.stderr.on('data', (chunk) => (output += chunk.toString()))
    child.on('error', (error) => {
      const reason = error.code === 'ENOENT' ? 'not found: install Docker, then start it' : error.message
      resolve({ started: false, passed: false, output: `${command}: ${reason}` })
    })
    child.on('close', (code) => {
      resolve({ started: true, passed: code === 0, output: stripVTControlCharacters(output) })
    })
  })
}

function failure(output) {
  return Object.assign(new Error(output), { output })
}

function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

// Keeps the end of a long output: the reason of a failure is at its end.
function lastLines(text, count) {
  return text.trimEnd().split('\n').slice(-count).join('\n')
}
