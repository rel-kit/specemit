/**
 * The preview's site engine, Blume, an optional peer of the CLI. It is found
 * in `node_modules/blume` of the working directory or a parent, never
 * installed unless `--install` is passed, and run with `node` (Blume needs
 * Node.js 22.19 or newer, also when the CLI runs on Bun) as a child process
 * owned by the caller's scope: closing the scope (an interrupt) stops it and
 * frees its port. Its output is forwarded to stderr so stdout stays free for
 * `--json`. The install command follows the project's lockfile.
 */
import * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import * as Option from 'effect/Option'
import type * as Path from 'effect/Path'
import * as ChildProcess from 'effect/process/ChildProcess'
import type * as ChildProcessSpawner from 'effect/process/ChildProcessSpawner'
import * as Schema from 'effect/Schema'
import type * as Stdio from 'effect/Stdio'
import * as Stream from 'effect/Stream'
import { PreviewFailed } from '../errors'
import type { InstallCommand } from './preview.engine.types'
export type * from './preview.engine.types'

/** The Blume versions the emitted docs and the preview are written for. */
const blumeRange = '^2.2.0'

/** Lockfiles and the command that adds a dev dependency with that package manager. */
const managers: ReadonlyArray<
  readonly [string, string, ReadonlyArray<string>]
> = [
  ['bun.lock', 'bun', ['add', '--dev']],
  ['bun.lockb', 'bun', ['add', '--dev']],
  ['pnpm-lock.yaml', 'pnpm', ['add', '--save-dev']],
  ['yarn.lock', 'yarn', ['add', '--dev']],
]

/** The `bin` field of Blume's `package.json`. */
const BlumePackage = Schema.Struct({
  bin: Schema.Struct({ blume: Schema.String }),
})

/**
 * The command that installs Blume as a dev dependency of the project.
 * @param fs - Platform file system.
 * @param path - Platform path service.
 * @param cwd - Project folder.
 * @returns The command for the project's package manager (npm when no lockfile matches).
 */
export const installCommand = Effect.fn('PreviewEngine.installCommand')(
  function* (fs: FileSystem.FileSystem, path: Path.Path, cwd: string) {
    for (const [lockfile, command, args] of managers)
      if (
        yield* fs
          .exists(path.join(cwd, lockfile))
          .pipe(Effect.orElseSucceed(() => false))
      ) {
        const all = [...args, `blume@${blumeRange}`]
        return {
          command,
          args: all,
          display: [command, ...all].join(' '),
        } satisfies InstallCommand
      }
    const args = ['install', '--save-dev', `blume@${blumeRange}`]
    return {
      command: 'npm',
      args,
      display: ['npm', ...args].join(' '),
    } satisfies InstallCommand
  },
)

/**
 * Find `node_modules/blume/package.json` in the project folder or any parent,
 * the folders Node's resolution searches. This reads the file system on every
 * call on purpose: Bun's `createRequire` keeps a failed lookup for the rest of
 * the process, so a lookup made before `--install` would still fail after it.
 * @param fs - Platform file system.
 * @param path - Platform path service.
 * @param cwd - Project folder the search starts from.
 * @returns The absolute path of Blume's `package.json`, or none.
 */
const findBlumePackage = Effect.fn('PreviewEngine.findPackage')(function* (
  fs: FileSystem.FileSystem,
  path: Path.Path,
  cwd: string,
) {
  for (let dir = path.resolve(cwd); ; dir = path.dirname(dir)) {
    const candidate = path.join(dir, 'node_modules', 'blume', 'package.json')
    if (yield* fs.exists(candidate).pipe(Effect.orElseSucceed(() => false)))
      return Option.some(candidate)
    if (path.dirname(dir) === dir) return Option.none<string>()
  }
})

/**
 * Find Blume's executable from the project.
 * @param fs - Platform file system.
 * @param path - Platform path service.
 * @param cwd - Project folder resolution starts from.
 * @returns The absolute path of `bin/blume.mjs`, or none when Blume is not installed.
 */
export const locateBlume = Effect.fn('PreviewEngine.locate')(function* (
  fs: FileSystem.FileSystem,
  path: Path.Path,
  cwd: string,
) {
  const manifest = yield* findBlumePackage(fs, path, cwd)
  if (Option.isNone(manifest)) return Option.none<string>()
  const text = yield* fs.readFileString(manifest.value).pipe(Effect.option)
  const decoded = yield* Option.match(text, {
    onNone: () => Effect.succeed(Option.none()),
    onSome: (json) =>
      Effect.option(
        Schema.decodeUnknownEffect(Schema.fromJsonString(BlumePackage))(json),
      ),
  })
  return Option.map(decoded, (pkg) =>
    path.join(path.dirname(manifest.value), pkg.bin.blume),
  )
})

/**
 * Run a command to completion in a scope, forwarding its output to stderr.
 * @param spawner - Platform process spawner.
 * @param stdio - Process streams; the child's stdout and stderr go to stderr.
 * @param command - Executable.
 * @param args - Arguments.
 * @param cwd - Working directory of the child.
 * @param step - What runs, for the failure.
 * @returns The exit code; `PreviewFailed` when the process cannot start. Interrupting it stops the child.
 */
export const runForwarded = (
  spawner: ChildProcessSpawner.ChildProcessSpawner['Service'],
  stdio: Stdio.Stdio,
  command: string,
  args: ReadonlyArray<string>,
  cwd: string,
  step: PreviewFailed['step'],
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const handle = yield* spawner.spawn(
        ChildProcess.make(command, args, {
          cwd,
          stdout: 'pipe',
          stderr: 'pipe',
          killSignal: 'SIGTERM',
          forceKillAfter: '3 seconds',
        }),
      )
      // The output pump is a scoped child fiber, so it stops with the process.
      yield* Effect.forkScoped(
        Stream.run(handle.all, stdio.stderr()).pipe(Effect.ignore),
      )
      return Number(yield* handle.exitCode)
    }),
  ).pipe(
    Effect.mapError(
      (error) =>
        new PreviewFailed({
          step,
          detail: `${command} could not run (${error.message})`,
        }),
    ),
  )
