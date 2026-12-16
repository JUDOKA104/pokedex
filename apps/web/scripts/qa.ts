/*
 * Runs every quality check of the web app in parallel, then prints each report.
 * Same entry point locally and in CI: `npm run qa`.
 * In GitHub Actions, it also publishes the results as a step output, read by the CI job.
 */
import { spawn } from 'node:child_process'
import { appendFile, readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { performance } from 'node:perf_hooks'
import { stripVTControlCharacters } from 'node:util'
import { gzipSync } from 'node:zlib'

interface Check {
  name: string
  tool: string
  script: string
  // Turns the output of the check (without colors) into a short summary for the report.
  describe: (output: string, passed: boolean) => string | Promise<string>
}

// Same shape as the results of apps/api/bin/qa: the CI job renders both in one report.
interface CheckResult {
  name: string
  tool: string
  passed: boolean
  seconds: number
  details: string
  output: string
}

const JUNIT_REPORT = 'reports/vitest.junit.xml'
const BUILD_ASSETS = 'dist/assets'
const OUTPUT_LINES = 80

const checks: Check[] = [
  { name: 'Formatting', tool: 'Prettier', script: 'format:check', describe: describeFormatting },
  { name: 'Lint', tool: 'oxlint', script: 'lint', describe: describeLint },
  // The packages shipped to the browser against the npm advisories: a known flaw stops the pull request.
  { name: 'Dependencies', tool: 'npm audit', script: 'audit:shipped', describe: describeAudit },
  {
    name: 'Tests',
    tool: 'Vitest',
    script: 'test',
    describe: () => describeJunitReport(JUNIT_REPORT),
  },
  {
    name: 'Type check and build',
    tool: 'TypeScript, Vite',
    script: 'build',
    describe: describeBuild,
  },
]

const inGithubActions = process.env.GITHUB_ACTIONS === 'true'
const colors = inGithubActions || process.stdout.isTTY

// Promise.all keeps the declared order of the checks, whatever order they ended in.
const results = await Promise.all(checks.map(run))
const failed = results.filter((result) => !result.passed).map((result) => result.name)

console.log(failed.length === 0 ? '\nEvery check passed.' : `\nFailed: ${failed.join(', ')}.`)

const outputPath = process.env.GITHUB_OUTPUT
if (outputPath) {
  await appendFile(outputPath, `report=${JSON.stringify({ app: 'Web', checks: results })}\n`)
}

process.exitCode = failed.length === 0 ? 0 : 1

// Runs one check, then prints its report as soon as it ends.
async function run(check: Check): Promise<CheckResult> {
  const startedAt = performance.now()
  const { passed, output } = await runScript(check.script)
  const result: CheckResult = {
    name: check.name,
    tool: check.tool,
    passed,
    seconds: Math.round((performance.now() - startedAt) / 100) / 10,
    details: await check.describe(stripVTControlCharacters(output), passed),
    output: passed ? '' : lastLines(output, OUTPUT_LINES),
  }

  const details = result.details ? `, ${result.details}` : ''
  console.log(
    `\n${passed ? '[PASS]' : '[FAIL]'} ${check.name} (${result.seconds.toFixed(1)}s)${details}`,
  )
  if (!passed) {
    console.log(output)
  }

  return result
}

function runScript(script: string): Promise<{ passed: boolean; output: string }> {
  return new Promise((resolve) => {
    const child = spawn(`npm run --silent ${script}`, {
      shell: true,
      env: { ...process.env, FORCE_COLOR: colors ? '1' : '0' },
    })
    let output = ''
    child.stdout.on('data', (chunk: Buffer) => (output += chunk.toString()))
    child.stderr.on('data', (chunk: Buffer) => (output += chunk.toString()))
    child.on('close', (code) => resolve({ passed: code === 0, output }))
  })
}

// Returns "0 files to format" from the report of Prettier.
function describeFormatting(output: string): string {
  const files = output.split('\n').filter((line) => /^\[warn\] (?!Code style issues)/.test(line))

  return `${plural(files.length, 'file')} to format`
}

// Returns "0 vulnerabilities", or how many npm audit found.
function describeAudit(output: string): string {
  const found = /(\d+) (?:\w+ severity )?vulnerabilit/.exec(output)

  return found ? plural(Number(found[1]), 'vulnerability', 'vulnerabilities') : ''
}

// Returns "6 files, 116 rules, 0 warnings, 0 errors" from the summary of oxlint.
function describeLint(output: string): string {
  const found = /Found (\d+) warnings? and (\d+) errors?/.exec(output)
  const scope = /on (\d+) files? with (\d+) rules?/.exec(output)
  if (!found || !scope) {
    return ''
  }

  return [
    plural(Number(scope[1]), 'file'),
    plural(Number(scope[2]), 'rule'),
    plural(Number(found[1]), 'warning'),
    plural(Number(found[2]), 'error'),
  ].join(', ')
}

// Returns "16 modules, 69.3 kB gzipped" from the output of Vite and the built assets.
async function describeBuild(output: string, passed: boolean): Promise<string> {
  const modules = /(\d+) modules? transformed/.exec(output)
  if (!passed || !modules) {
    return ''
  }

  // What a browser downloads: the source maps are only read by its developer tools.
  const assets = (await readdir(BUILD_ASSETS)).filter((asset) => !asset.endsWith('.map'))
  const contents = await Promise.all(assets.map((asset) => readFile(join(BUILD_ASSETS, asset))))
  const gzippedBytes = contents.reduce((total, content) => total + gzipSync(content).length, 0)

  return `${plural(Number(modules[1]), 'module')}, ${(gzippedBytes / 1000).toFixed(1)} kB gzipped`
}

// Returns "3 tests" (plus failures), or an empty string when Vitest wrote no report.
async function describeJunitReport(path: string): Promise<string> {
  const report = await readFile(path, 'utf8').catch(() => '')
  const root = /<testsuites\b[^>]*>/.exec(report)?.[0]
  if (!root) {
    return ''
  }

  const count = (attribute: string): number =>
    Number(new RegExp(`\\b${attribute}="(\\d+)"`).exec(root)?.[1] ?? 0)
  const failures = count('failures') + count('errors')
  const parts = [plural(count('tests'), 'test')]
  if (failures > 0) {
    parts.push(`${failures} failed`)
  }

  return parts.join(', ')
}

function plural(count: number, word: string, words = `${word}s`): string {
  return `${count} ${count === 1 ? word : words}`
}

// Keeps the end of a long output: the report of a failed check is at its end.
function lastLines(text: string, count: number): string {
  return text.trimEnd().split('\n').slice(-count).join('\n')
}
