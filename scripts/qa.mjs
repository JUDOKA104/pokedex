// Checks the scripts and documents of the repository, outside apps/: formatting, lint and tests, in parallel.
// Same entry point locally and in CI: `npm run qa` from the root of the repository.
// In GitHub Actions, it also publishes the results as a step output, read by the CI job.
import { failure, plural, publish, runCheck, runScript } from './checks.mjs'

const results = await Promise.all([
  runCheck('Formatting', 'Prettier', () => script('format:check', describeFormatting)),
  runCheck('Lint', 'oxlint', () => script('lint', describeLint)),
  runCheck('Tests', 'node:test', () => script('test', describeTests)),
])
await publish('Repository', results)

async function script(name, describe) {
  const { passed, output } = await runScript(name)
  if (!passed) {
    throw failure(output)
  }

  return describe(output)
}

// Returns "every file formatted" when Prettier found nothing to change.
function describeFormatting(output) {
  return /All matched files use Prettier code style/.test(output) ? 'every file formatted' : ''
}

// Returns "5 files, 0 warnings, 0 errors" from the summary of oxlint.
function describeLint(output) {
  const found = /Found (\d+) warnings? and (\d+) errors?/.exec(output)
  const scope = /on (\d+) files?/.exec(output)
  if (!found || !scope) {
    return ''
  }

  return [
    plural(Number(scope[1]), 'file'),
    plural(Number(found[1]), 'warning'),
    plural(Number(found[2]), 'error'),
  ].join(', ')
}

// Returns "9 tests" from the summary of node:test.
function describeTests(output) {
  const tests = /^\S* ?tests (\d+)$/m.exec(output)

  return tests ? plural(Number(tests[1]), 'test') : ''
}
