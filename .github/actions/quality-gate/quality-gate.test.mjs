import assert from 'node:assert/strict'
import { test } from 'node:test'
import { qualityReport } from './quality-gate.mjs'

const check = (name, passed, output = '') => ({
  name,
  tool: 'Tool',
  passed,
  seconds: 1.25,
  details: `${name} details`,
  output,
})
const job = (app, result, checks) => ({
  result,
  outputs: { report: JSON.stringify({ app, checks }) },
})

test('passes when every job succeeded, with one row per check', () => {
  const report = qualityReport({
    api: job('API', 'success', [check('Tests', true), check('Static analysis', true)]),
    web: job('Web', 'success', [check('Lint', true)]),
  })

  assert.equal(report.passed, true)
  assert.equal(report.headline, '**Passed.** 3 of 3 checks passed, in 2 jobs.')
  assert.match(
    report.summary,
    /^\| API \| Static analysis \| Tool \| Passed \| Static analysis details \| 1\.3 s \|$/m,
  )
  assert.doesNotMatch(report.summary, /<details>/)
})

test('names the failed checks, and shows their output without colors or workflow commands', () => {
  const output = '::error file=src/App.tsx::Unused variable\n\u001b[31m1 error\u001b[39m'
  const report = qualityReport({
    web: job('Web', 'failure', [check('Lint', false, output), check('Tests', true)]),
  })

  assert.equal(report.passed, false)
  assert.equal(report.headline, '**Failed.** Web Lint.')
  assert.match(report.summary, /\| Web \| Lint \| Tool \| \*\*Failed\*\* \|/)
  assert.match(
    report.summary,
    /<summary>Web, Lint \(Tool\): last lines of the output<\/summary>\n\n````text\n1 error\n````/,
  )
})

test('reports a job that stopped before its checks', () => {
  const report = qualityReport({
    api: { result: 'cancelled', outputs: {} },
    web: job('Web', 'success', [check('Lint', true)]),
  })

  assert.equal(report.passed, false)
  assert.equal(report.headline, '**Failed.** `api` job.')
  assert.match(
    report.summary,
    /\| `api` \| Job \| \| \*\*Cancelled\*\* \| Stopped before the checks/,
  )
})

test('passes when a job was skipped on purpose, and says so', () => {
  const report = qualityReport({
    web: job('Web', 'success', [check('Lint', true)]),
    production: { result: 'skipped', outputs: {} },
  })

  assert.equal(report.passed, true)
  assert.equal(
    report.headline,
    '**Passed.** 1 of 1 checks passed, in 1 job. Skipped: `production`.',
  )
  assert.doesNotMatch(report.summary, /\| `production` \| Job/)
})
