// Reads the needs context (NEEDS, JSON) of the CI job, writes a single quality report to the
// job summary, and exits with an error unless every job succeeded.
// Each job publishes its results in its "report" output: { app, checks: [{ name, tool, passed,
// seconds, details, output }] } (see apps/api/bin/qa, apps/web/scripts/qa.ts and scripts/checks.mjs).
import { appendFileSync } from 'node:fs'
import { stripVTControlCharacters } from 'node:util'

if (import.meta.main) {
  const report = qualityReport(JSON.parse(process.env.NEEDS ?? '{}'))

  if (process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${report.summary}\n`)
  } else {
    console.log(report.summary)
  }

  console.log(report.headline.replaceAll('**', ''))
  process.exitCode = report.passed ? 0 : 1
}

/**
 * @param {Record<string, { result: string, outputs?: { report?: string } }>} needs the needs context of the CI job
 * @returns {{ passed: boolean, headline: string, summary: string }} the summary is Markdown
 */
export function qualityReport(needs) {
  const jobs = Object.entries(needs).map(([id, job]) => {
    const report = job.outputs?.report ? JSON.parse(job.outputs.report) : null

    return { id, result: job.result, app: report?.app ?? `\`${id}\``, checks: report?.checks ?? [] }
  })

  const checks = jobs.flatMap((job) => job.checks.map((check) => ({ app: job.app, ...check })))
  const failedChecks = checks.filter((check) => !check.passed)
  // A job skipped on purpose, such as the production image outside main, is not a failure.
  const skipped = jobs.filter((job) => job.result === 'skipped')
  const ran = jobs.length - skipped.length
  // A job can fail before its checks run (setup, install): it then has no report.
  const jobsWithoutReport = jobs.filter(
    (job) => !['success', 'skipped'].includes(job.result) && job.checks.length === 0,
  )
  const passed = jobs.every((job) => ['success', 'skipped'].includes(job.result))

  const failures = [
    ...failedChecks.map((check) => `${check.app} ${check.name}`),
    ...jobsWithoutReport.map((job) => `${job.app} job`),
  ]
  const skippedNote =
    skipped.length === 0 ? '' : ` Skipped: ${skipped.map((job) => job.app).join(', ')}.`
  const headline = passed
    ? `**Passed.** ${checks.length} of ${checks.length} checks passed, in ${ran} job${ran === 1 ? '' : 's'}.${skippedNote}`
    : `**Failed.** ${failures.join(', ')}.`

  const summary = [
    '## Quality report',
    '',
    headline,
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

  return { passed, headline, summary }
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
