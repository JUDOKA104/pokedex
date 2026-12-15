// Runs a command of the Symfony console in the api container of the Docker stack.
import { spawn } from 'node:child_process'

// Returns its standard output; input, if given, is written to its standard input.
export function symfonyConsole(args, { cwd, input } = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn('docker', ['compose', 'exec', '-T', 'api', 'php', 'bin/console', ...args], {
      cwd,
    })
    const stdout = []
    const stderr = []
    child.stdout.on('data', (chunk) => stdout.push(chunk))
    child.stderr.on('data', (chunk) => stderr.push(chunk))
    child.on('error', (error) => reject(new Error(`Docker could not be run: ${error.message}`)))
    child.on('close', (code) => {
      const output = Buffer.concat(stdout).toString()
      if (code === 0) {
        resolve(output)
      } else {
        reject(
          new Error(
            `bin/console ${args.join(' ')} failed:\n${Buffer.concat(stderr)}${output}`.trim(),
          ),
        )
      }
    })
    child.stdin.end(input)
  })
}
