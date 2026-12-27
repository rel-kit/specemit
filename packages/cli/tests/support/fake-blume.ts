/**
 * A stand-in for the `blume` package, installed into a spec's temporary
 * project so `specemit preview` finds it the way it finds the real one (in
 * `node_modules/blume` of the working directory or a parent). `build` writes `dist/index.html`
 * listing the composed `content/` folder; `dev --port N [--host H]` serves
 * `ok` on H:N until it receives SIGTERM. Like the real Blume on macOS, it
 * binds `::1` when no `--host` is given. No real Blume, Astro or network.
 */
import { writeFiles } from './files'

/** The fake executable: Node ESM, no dependencies. */
const bin = `import { createServer } from 'node:http'
import { mkdirSync, readdirSync, writeFileSync } from 'node:fs'
const [command, ...rest] = process.argv.slice(2)
if (command === 'build') {
  mkdirSync('dist', { recursive: true })
  writeFileSync('dist/index.html', '<h1>fake blume</h1>' + readdirSync('content').sort().join(','))
  process.exit(0)
}
if (command === 'dev') {
  const port = Number(rest[rest.indexOf('--port') + 1])
  const host = rest.includes('--host') ? rest[rest.indexOf('--host') + 1] : '::1'
  const server = createServer((request, response) => response.end('ok')).listen(port, host)
  process.on('SIGTERM', () => server.close(() => process.exit(0)))
} else process.exit(3)
`

/** The fake package's files, keyed by path relative to the project. */
export const fakeBlumeFiles: Readonly<Record<string, string>> = {
  'node_modules/blume/package.json': JSON.stringify({
    name: 'blume',
    version: '2.2.6',
    type: 'module',
    bin: { blume: 'bin/blume.mjs' },
  }),
  'node_modules/blume/bin/blume.mjs': bin,
}

/**
 * Install the fake Blume under `<cwd>/node_modules/blume`.
 * @param cwd - The spec's project folder.
 * @returns A lazy write.
 */
export const installFakeBlume = (cwd: string) => writeFiles(cwd, fakeBlumeFiles)
