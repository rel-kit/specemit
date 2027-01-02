/**
 * Proves that `specemit init` sets up every supported kind of monorepo:
 * `bun run test:monorepos`. It builds the CLI, then for each kind creates a
 * project with pinned tools in a temporary folder, answers the questions of
 * `init` in a real terminal, and checks the changed files, the project's own
 * install, lint, type check, build and format check, a built app that calls a
 * local API through the SDK, and one call through the MCP server. Kinds run one
 * at a time; the first failed check is named and stops the run.
 *
 * Flags: `--only <kind>`, `--help`. Needs network access. It is run by hand
 * and is not part of CI. No temporary folder, server or process is left
 * behind. The program is in `verify-monorepos/`.
 */
import path from 'node:path'
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Console from 'effect/Console'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CommandRunner } from './verify-cli-package/command-runner.service'
import { step } from './verify-cli-package/verify.step'
import { selectedKinds, usage } from './verify-monorepos/flags'
import { verifyKind } from './verify-monorepos/kind.workflow'
import { Terminal } from './verify-monorepos/terminal.service'

const argv = process.argv.slice(2)
const repository = path.resolve(import.meta.dirname, '..')
const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)
const services = Layer.mergeAll(CommandRunner.layer, Terminal.layer).pipe(
  Layer.provideMerge(BunChildProcessSpawner.layer),
  Layer.provideMerge(platform),
)

/** Build the CLI, so an old build is never tested, and run the kinds. */
const verify = Effect.gen(function* () {
  const kinds = yield* selectedKinds(argv)
  const runner = yield* CommandRunner
  yield* step(
    'build the CLI',
    runner.succeed({
      command: process.execPath,
      args: ['run', '--cwd', 'packages/cli', 'build'],
      cwd: repository,
      timeoutMs: 600_000,
    }),
  )
  for (const kind of kinds) yield* verifyKind(kind, repository)
  yield* Console.log(`\nVerified ${kinds.map(({ name }) => name).join(', ')}.`)
})

/** `--help` prints the flags and builds nothing. */
const program = Effect.suspend(() =>
  argv.includes('--help') || argv.includes('-h')
    ? Console.log(usage)
    : verify.pipe(Effect.provide(services)),
).pipe(Effect.tapError((error) => Console.error(`\n${error.message}`)))

// The failure is printed above, in one message; runMain only sets the exit code.
BunRuntime.runMain(program, { disableErrorReporting: true })
