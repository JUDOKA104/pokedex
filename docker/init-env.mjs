// Creates .env from .env.example, with a random value for every empty setting (database user, password…).
// Run once after cloning, from the root of the repository: `node docker/init-env.mjs`.
// An existing .env is never overwritten: delete it first to generate new values.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const EXAMPLE_FILE = new URL('../.env.example', import.meta.url)
const ENV_FILE = new URL('../.env', import.meta.url)

if (import.meta.main) {
  if (existsSync(ENV_FILE)) {
    console.log('.env already exists: nothing changed.')
  } else {
    const { content, generated } = fillSettings(readFileSync(EXAMPLE_FILE, 'utf8'))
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
