// Creates .env from .env.example, with a random value for every empty setting (database user, password…).
// Run once after cloning, from the root of the repository: `node docker/init-env.mjs`.
// An existing .env keeps its values: only the settings added to the example since are appended.
// Delete .env first to generate new values.
import { randomBytes } from 'node:crypto'
import { appendFileSync, existsSync, readFileSync, writeFileSync } from 'node:fs'

const EXAMPLE_FILE = new URL('../.env.example', import.meta.url)
const ENV_FILE = new URL('../.env', import.meta.url)

if (import.meta.main) {
  const example = readFileSync(EXAMPLE_FILE, 'utf8')
  if (existsSync(ENV_FILE)) {
    const { content, added } = missingSettings(readFileSync(ENV_FILE, 'utf8'), example)
    if (added.length === 0) {
      console.log('.env already has every setting: nothing changed.')
    } else {
      appendFileSync(ENV_FILE, content)
      console.log(`Added ${added.join(', ')} to .env.`)
    }
  } else {
    const { content, generated } = fillSettings(example)
    writeFileSync(ENV_FILE, content)
    console.log(`Created .env, with generated values for ${generated.join(', ')}.`)
  }
}

/**
 * Gives a value to every empty setting of the example: a user name for *_USER, a secret for the others.
 * Letters and digits only: the values also go into the database URL of the API.
 *
 * @param {string} example the content of .env.example
 * @param {(bytes: number) => string} random hexadecimal characters for that many random bytes
 * @returns {{ content: string, generated: string[] }} the content of .env, and the settings it filled
 */
export function fillSettings(example, random = randomHex) {
  const generated = []
  const content = example.replace(/^([A-Z_]+)=$/gm, (_, name) => {
    generated.push(name)

    return `${name}=${name.endsWith('_USER') ? `pokedex_${random(4)}` : random(16)}`
  })

  return { content, generated }
}

function randomHex(bytes) {
  return randomBytes(bytes).toString('hex')
}

/**
 * The settings of the example that an existing .env lacks, filled like a new .env.
 *
 * @param {string} env the content of the existing .env
 * @param {string} example the content of .env.example
 * @param {(bytes: number) => string} random hexadecimal characters for that many random bytes
 * @returns {{ content: string, added: string[] }} the lines to append to .env, and the settings they add
 */
export function missingSettings(env, example, random = randomHex) {
  const known = new Set(env.match(/^[A-Z_]+(?==)/gm))
  const lines =
    example.match(/^[A-Z_]+=.*$/gm)?.filter((line) => !known.has(line.split('=')[0])) ?? []
  const { content } = fillSettings(lines.join('\n'), random)
  const added = lines.map((line) => line.split('=')[0])

  return {
    content: added.length === 0 ? '' : `${env.endsWith('\n') ? '' : '\n'}${content}\n`,
    added,
  }
}
