// Creates .env from .env.example, with a random value for every empty setting (database user, password…).
// Run once after cloning, from the root of the repository: `node docker/init-env.mjs`.
// An existing .env is never overwritten: delete it first to generate new values.
import { randomBytes } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'

const EXAMPLE_FILE = new URL('../.env.example', import.meta.url)
const ENV_FILE = new URL('../.env', import.meta.url)

if (existsSync(ENV_FILE)) {
  console.log('.env already exists: nothing changed.')
} else {
  const generated = []
  // Letters and digits only: the values also go into the database URL of the API.
  const content = readFileSync(EXAMPLE_FILE, 'utf8').replace(/^([A-Z_]+)=$/gm, (_, name) => {
    generated.push(name)
    const value = name.endsWith('_USER') ? `pokedex_${randomHex(4)}` : randomHex(16)

    return `${name}=${value}`
  })
  writeFileSync(ENV_FILE, content)
  console.log(`Created .env, with generated values for ${generated.join(', ')}.`)
}

function randomHex(bytes) {
  return randomBytes(bytes).toString('hex')
}
