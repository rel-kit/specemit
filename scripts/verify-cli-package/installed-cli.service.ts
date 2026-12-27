/**
 * The `InstalledCli` service: every invocation of the packed CLI. It always
 * starts the entry file inside the project's own `node_modules` (never the
 * workspace build), with the project as working directory, a `PATH` free of the
 * repository's binaries and no terminal, so the run is what a script or CI job
 * on a clean machine would do. `run` picks the runtime executable (Node or
 * Bun) from the options; `runLink` uses the `.bin` link npm created, which
 * proves the `bin` field and the file's shebang; `runTool` runs an installed
 * dependency's script (the TypeScript compiler) with Node.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CommandRunner } from './command-runner.service'
import type { InstalledCliShape } from './installed-cli.types'
import { VerifySettings } from './verify.settings'
export type * from './installed-cli.types'

/** Deadline for one CLI run; generating every target of a large API stays well under it. */
const runTimeout = 300_000

/** Launches the packed CLI under Node and Bun. */
export class InstalledCli extends Context.Service<
  InstalledCli,
  InstalledCliShape
>()('specemit/verify/InstalledCli') {
  /** Capture the runner and settings; define the three launchers over them. */
  static readonly make = Effect.gen(function* () {
    const runner = yield* CommandRunner
    const { options } = yield* VerifySettings
    const env = { PATH: options.isolatedPath }
    const entry = (project: string) =>
      path.join(project, 'node_modules', 'specemit', 'dist', 'bin.js')
    const run: InstalledCliShape['run'] = Effect.fn('InstalledCli.run')(
      function* (runtime, project, args) {
        const command =
          runtime === 'node' ? options.nodeCommand : options.bunCommand
        return yield* runner.succeed({
          command,
          args: [entry(project), ...args],
          cwd: project,
          env,
          timeoutMs: runTimeout,
        })
      },
    )
    const runLink: InstalledCliShape['runLink'] = (project, args) =>
      runner.succeed({
        command: path.join(project, 'node_modules', '.bin', 'specemit'),
        args: [...args],
        cwd: project,
        env,
        timeoutMs: runTimeout,
      })
    const runTool: InstalledCliShape['runTool'] = (project, script, args) =>
      runner.succeed({
        command: options.nodeCommand,
        args: [path.join(project, 'node_modules', script), ...args],
        cwd: project,
        env,
        timeoutMs: runTimeout,
      })
    return InstalledCli.of({ run, runLink, runTool })
  })

  /** The live Layer; needs `CommandRunner` and `VerifySettings`. */
  static readonly layer = Layer.effect(this, this.make)
}
