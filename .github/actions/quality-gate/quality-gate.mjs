// Reads the needs context (NEEDS, JSON) of the CI job, writes a single quality report to the
// job summary, and exits with an error unless every job succeeded.
// Each job publishes its results in its "report" output: { app, checks: [{ name, tool, passed,
// seconds, details, output }] } (see apps/api/bin/qa and apps/web/scripts/qa.ts).
import { appendFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'

const jobs = Object.entries(JSON.parse(process.env.NEEDS ?? '{}')).map(([id, job]) => {
  const report = job.outputs?.report ? JSON.parse(job.outputs.report) : null

  return { id, result: job.result, app: report?.app ?? `\`${id}\``, checks: report?.checks ?? [] }
})

const checks = jobs.flatMap((job) => job.checks.map((check) => ({ app: job.app, ...check })))
const failedChecks = checks.filter((check) => !check.passed)
// A job can fail before its checks run (setup, install): it then has no report.
const jobsWithoutReport = jobs.filter((job) => job.result !== 'success' && job.checks.length === 0)
const passed = jobs.every((job) => job.result === 'success')

const summary = [
  '## Quality report',
  '',
  headline(),
  '',
  '| App | Check | Tool | Result | Details | Duration |',
  '| --- | --- | --- | --- | --- | ---: |',
  ...checks.map(
    (check) =>
      `| ${check.app} | ${check.name} | ${check.tool} | ${check.passed ? 'Passed' : '**Failed**'} | ${check.details} | ${check.seconds.toFixed(1)} s |`,
  ),
  ...jobsWithoutReport.map(
    (job) =>
      `| ${job.app} | Job | | **${capitalize(job.result)}** | Stopped before the checks: see the job log. | |`,
  ),
  '',
  ...failedChecks.flatMap((check) => [
    '<details>',
    `<summary>${check.app}, ${check.name} (${check.tool}): last lines of the output</summary>`,
    '',
    '````text',
    readableOutput(check.output),
    '````',
    '',
    '</details>',
    '',
  ]),
].join('\n')

if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`)
} else {
  console.log(summary)
}

console.log(headline().replaceAll('**', ''))
process.exitCode = passed ? 0 : 1

function headline() {
  if (passed) {
    return `**Passed.** ${checks.length} of ${checks.length} checks passed, in ${jobs.length} jobs.`
  }

  const failures = [
    ...failedChecks.map((check) => `${check.app} ${check.name}`),
    ...jobsWithoutReport.map((job) => `${job.app} job`),
  ]

  return `**Failed.** ${failures.join(', ')}.`
}

// Removes colors, and the workflow commands (::error ...) that GitHub already turned into annotations.
function readableOutput(output) {
  return stripVTControlCharacters(output)
    .split('\n')
    .filter((line) => !line.startsWith('::'))
    .join('\n')
    .trim()
}

function capitalize(text) {
  return text.charAt(0).toUpperCase() + text.slice(1)
}
