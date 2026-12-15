import assert from 'node:assert/strict'
import { test } from 'node:test'
import { failure, lastLines, plural, runCheck, runCommand } from './checks.mjs'

// The report of each check is printed: kept quiet here.
test.beforeEach((context) => context.mock.method(console, 'log', () => {}))

test('a check that returns passes, with its details', async () => {
  const result = await runCheck('Tests', 'node:test', async () => '3 tests')

  assert.deepEqual(
    { ...result, seconds: 0 },
    {
      name: 'Tests',
      tool: 'node:test',
      passed: true,
      seconds: 0,
      details: '3 tests',
      output: '',
    },
  )
})

test('a check that throws fails, with the end of its output', async () => {
  const output = Array.from({ length: 100 }, (_, line) => `line ${line + 1}`).join('\n')

  const result = await runCheck('Lint', 'oxlint', async () => {
    throw failure(output)
  })

  assert.equal(result.passed, false)
  assert.equal(result.output.split('\n').length, 80)
  assert.ok(result.output.endsWith('line 100'))
})

test('a command that cannot start fails without throwing', async () => {
  const result = await runCommand('a-command-that-does-not-exist', [])

  assert.deepEqual(result, {
    started: false,
    passed: false,
    output: 'a-command-that-does-not-exist: not found: is it installed?',
  })
})

test('a command passes when it exits with 0, and its output has no colors', async () => {
  const script = "process.stdout.write('\\u001b[32mok\\u001b[39m'); process.exitCode = 3"

  assert.deepEqual(await runCommand(process.execPath, ['--eval', script]), {
    started: true,
    passed: false,
    output: 'ok',
  })
})

test('words and lines', () => {
  assert.equal(plural(1, 'test'), '1 test')
  assert.equal(plural(2, 'test'), '2 tests')
  assert.equal(lastLines('a\nb\nc\n', 2), 'b\nc')
})
