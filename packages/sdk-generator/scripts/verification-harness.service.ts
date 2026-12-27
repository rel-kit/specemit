import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Scope from 'effect/Scope'
import * as Stream from 'effect/Stream'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import type { VerificationHarnessShape } from './verification-harness.service.types'

/** Verification-only process capabilities; unstable implementations remain behind this adapter. */
const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)

/**
 * Own trusted fixture processes and temporary directories for an executable verification scope.
 * @remarks This service never executes untrusted uploaded/generated input in production.
 */
export class VerificationHarnessService extends Context.Service<
  VerificationHarnessService,
  VerificationHarnessShape
>()('@specemit/VerificationHarnessService') {
  /** Acquire the shared executable scope once; persistent children belong to that scope. */
  static readonly make = Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const spawner = yield* ChildProcessSpawner
    const scope = yield* Scope.Scope
    return VerificationHarnessService.of({
      /**
       * Allocate a fixture directory in the executable's acquired scope.
       * @param prefix - Fixture-specific temporary basename prefix.
       * @returns A lazy absolute path, or PlatformError; the owning scope removes the directory after its children close.
       */
      temporaryDirectory: (prefix) =>
        fs
          .makeTempDirectoryScoped({ prefix })
          .pipe(Effect.provideService(Scope.Scope, scope)),

      /**
       * Start a trusted fixture process with explicitly selected environment variables.
       * @param command - Fixed executable followed by its arguments; must contain an executable.
       * @param cwd - Fixture directory used as the child's working directory.
       * @param env - Explicit additions to PATH, HOME and LANG; parent secrets are not inherited.
       * @returns A lazy process handle, or PlatformError; its process tree belongs to the service's scope.
       * @remarks The caller must consume output streams and wait for readiness. Scope closure finalizes the child on every outcome.
       */
      start: Effect.fn('verification.start')(
        (
          command: readonly string[],
          cwd: string,
          env: Record<string, string> = {},
        ) =>
          observeOperation(
            'verification.start',
            spawner
              .spawn(
                ChildProcess.make(command[0]!, command.slice(1), {
                  cwd,
                  env: {
                    PATH: process.env.PATH ?? '',
                    HOME: process.env.HOME ?? '',
                    LANG: 'C.UTF-8',
                    ...env,
                  },
                  extendEnv: false,
                  stdin: 'ignore',
                  stdout: 'pipe',
                  stderr: 'pipe',
                }),
              )
              .pipe(Effect.provideService(Scope.Scope, scope)),
          ),
      ),

      /**
       * Run a trusted command while concurrently draining both output streams.
       * @param command - Fixed executable followed by its arguments; must contain an executable.
       * @param cwd - Fixture directory used as the child's working directory.
       * @param timeout - Deadline in milliseconds; defaults to 120,000.
       * @returns Lazy stdout text, or a process, timeout or nonzero-exit failure after cleanup.
       * @remarks Each command gets a child scope. Completion, failure and interruption finalize its process tree before return.
       */
      run: Effect.fn('verification.run')(
        (command: readonly string[], cwd: string, timeout = 120_000) =>
          observeOperation(
            'verification.run',
            Effect.scoped(
              Effect.gen(function* () {
                const child = yield* spawner.spawn(
                  ChildProcess.make(command[0]!, command.slice(1), {
                    cwd,
                    env: {
                      PATH: process.env.PATH ?? '',
                      HOME: process.env.HOME ?? '',
                      LANG: 'C.UTF-8',
                    },
                    extendEnv: false,
                    stdin: 'ignore',
                    stdout: 'pipe',
                    stderr: 'pipe',
                  }),
                )
                const [code, stdout, stderr] = yield* Effect.all(
                  [
                    child.exitCode,
                    Stream.mkString(Stream.decodeText(child.stdout)),
                    Stream.mkString(Stream.decodeText(child.stderr)),
                  ],
                  { concurrency: 3 },
                )
                if (Number(code) !== 0)
                  return yield* Effect.fail(
                    new Error(
                      `${command.slice(0, 2).join(' ')} failed (${code}):\n${stdout}\n${stderr}`,
                    ),
                  )
                return stdout
              }),
            ).pipe(Effect.timeout(timeout)),
            command[0] === 'ps' ? 'Debug' : 'Info',
          ),
      ),
    })
  })

  /** Live test capabilities finalize children before their temporary directories. */
  static readonly layer = Layer.effect(this, this.make).pipe(
    Layer.provide(BunChildProcessSpawner.layer.pipe(Layer.provide(platform))),
    Layer.provide(platform),
  )
}
