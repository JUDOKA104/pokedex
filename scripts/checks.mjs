// Runs the checks of a quality script, prints each report as soon as it ends, then publishes them all.
// Shared by the check scripts of the repository: scripts/qa.mjs and docker/qa.mjs.
// Same report as apps/api/bin/qa and apps/web/scripts/qa.ts: { app, checks: [{ name, tool, passed,
// seconds, details, output }] }, read by the CI job (see .github/actions/quality-gate).
import { spawn } from 'node:child_process'
import { appendFile } from 'node:fs/promises'
import { performance } from 'node:perf_hooks'
import { stripVTControlCharacters } from 'node:util'

const OUTPUT_LINES = 80

/**
 * Runs one check, then prints its report. The check returns its details (such as "3 tests"),
 * or throws an error made by failure(), whose output explains what went wrong.
 *
 * @param {string} name
 * @param {string} tool
 * @param {() => Promise<string>} check
 */
export async function runCheck(name, tool, check) {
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

/**
 * Prints the outcome, publishes the results as a step output in GitHub Actions, and sets the exit code.
 *
 * @param {string} app the name of the report, such as "Stack"
 * @param {Awaited<ReturnType<typeof runCheck>>[]} results
 */
export async function publish(app, results) {
  const failed = results.filter((result) => !result.passed).map((result) => result.name)
  console.log(failed.length === 0 ? '\nEvery check passed.' : `\nFailed: ${failed.join(', ')}.`)

  if (process.env.GITHUB_OUTPUT) {
    await appendFile(
      process.env.GITHUB_OUTPUT,
      `report=${JSON.stringify({ app, checks: results })}\n`,
    )
  }

  process.exitCode = failed.length === 0 ? 0 : 1
}

/**
 * Runs a program and collects its output, without colors. Never rejects.
 *
 * @param {string} command such as "docker"
 * @param {string[]} args
 * @returns {Promise<{ started: boolean, passed: boolean, output: string }>}
 */
export function runCommand(command, args) {
  return collect(command, spawn(command, args))
}

/**
 * Runs a script of a package.json, as runCommand() does.
 *
 * @param {string} script such as "lint"
 * @param {string} [cwd] the folder of the package.json: the current one by default
 */
export function runScript(script, cwd = process.cwd()) {
  // Through the shell: npm is a batch file on Windows.
  return collect('npm', spawn(`npm run --silent ${script}`, { shell: true, cwd }))
}

/**
 * The error a check throws when it fails.
 *
 * @param {string} output what explains the failure
 */
export function failure(output) {
  return Object.assign(new Error(output), { output })
}

/**
 * @param {number} count
 * @param {string} word
 */
export function plural(count, word) {
  return `${count} ${word}${count === 1 ? '' : 's'}`
}

/**
 * Keeps the end of a long output: the reason of a failure is at its end.
 *
 * @param {string} text
 * @param {number} count
 */
export function lastLines(text, count) {
  return text.trimEnd().split('\n').slice(-count).join('\n')
}

function collect(command, child) {
  return new Promise((resolve) => {
    let output = ''
    child.stdout.on('data', (chunk) => (output += chunk.toString()))
    child.stderr.on('data', (chunk) => (output += chunk.toString()))
    child.on('error', (error) => {
      const reason = error.code === 'ENOENT' ? 'not found: is it installed?' : error.message
      resolve({ started: false, passed: false, output: `${command}: ${reason}` })
    })
    child.on('close', (code) => {
      resolve({ started: true, passed: code === 0, output: stripVTControlCharacters(output) })
    })
  })
}
