import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { fillSettings, missingSettings } from './init-env.mjs'

test('fills every empty setting, and only those', () => {
  const example = [
    '# Comment=',
    'POSTGRES_USER=',
    'POSTGRES_PASSWORD=',
    'POSTGRES_DB=pokedex',
    '',
  ].join('\n')

  const { content, generated } = fillSettings(example, (bytes) => 'ab'.repeat(bytes))

  assert.deepEqual(generated, ['POSTGRES_USER', 'POSTGRES_PASSWORD'])
  assert.equal(
    content,
    [
      '# Comment=',
      'POSTGRES_USER=pokedex_abababab',
      `POSTGRES_PASSWORD=${'ab'.repeat(16)}`,
      'POSTGRES_DB=pokedex',
      '',
    ].join('\n'),
  )
})

test('generates values safe in a database URL, different each time', () => {
  const example = readFileSync(new URL('../.env.example', import.meta.url), 'utf8')

  const first = fillSettings(example)
  const second = fillSettings(example)

  assert.ok(first.generated.length > 0)
  assert.match(first.content, /^POSTGRES_PASSWORD=[0-9a-f]{32}$/m)
  assert.doesNotMatch(first.content, /^[A-Z_]+=$/m)
  assert.notEqual(first.content, second.content)
})

test('appends to an existing .env only the settings it lacks', () => {
  const example = [
    '# Comment',
    'COMPOSE_FILE=compose.dev.yaml',
    'POSTGRES_USER=',
    'APP_SECRET=',
    '',
  ].join('\n')
  const env = 'POSTGRES_USER=pokedex_kept'

  const { content, added } = missingSettings(env, example, (bytes) => 'cd'.repeat(bytes))

  assert.deepEqual(added, ['COMPOSE_FILE', 'APP_SECRET'])
  assert.equal(content, `\nCOMPOSE_FILE=compose.dev.yaml\nAPP_SECRET=${'cd'.repeat(16)}\n`)
  assert.deepEqual(missingSettings(`${env}\n${content}`, example), { content: '', added: [] })
})
