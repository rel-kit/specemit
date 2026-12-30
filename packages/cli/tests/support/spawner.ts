/**
 * Process spawners for CLI specs that reach `--format` or `--verify`.
 * `recordingSpawner` accepts every command without starting anything and
 * records it, so a spec can assert which formatter ran and with what
 * arguments; `realSpawner` is Node's own, for the specs that run real
 * processes; `compilerSpawner` is that one running a chosen TypeScript
 * version; `missingCommandSpawner` fails every spawn the way the platform
 * does for a command that is not on `PATH`.
 */
import * as NodeChildProcessSpawner from '@effect/platform-node/NodeChildProcessSpawner'
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as NodePath from '@effect/platform-node/NodePath'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as PlatformError from 'effect/PlatformError'
import * as ChildProcess from 'effect/process/ChildProcess'
import * as ChildProcessSpawner from 'effect/process/ChildProcessSpawner'
import * as Sink from 'effect/Sink'
import * as Stream from 'effect/Stream'
import { createRequire } from 'node:module'
import path from 'node:path'

/** One command a recording spawner was asked to run. */
export type SpawnedCommand = {
  /** Executable name. */
  readonly command: string
  /** Arguments in order. */
  readonly args: ReadonlyArray<string>
}

/**
 * A handle for a process that exited at once with a code.
 * @param code - Exit code.
 * @returns The handle.
 */
export const finishedHandle = (code: number) =>
  ChildProcessSpawner.makeHandle({
    pid: ChildProcessSpawner.ProcessId(1),
    exitCode: Effect.succeed(ChildProcessSpawner.ExitCode(code)),
    isRunning: Effect.succeed(false),
    kill: () => Effect.void,
    stdin: Sink.drain,
    stdout: Stream.empty,
    stderr: Stream.empty,
    all: Stream.empty,
    getInputFd: () => Sink.drain,
    getOutputFd: () => Stream.empty,
    unref: Effect.succeed(Effect.void),
  })

/**
 * A spawner that records commands and exits at once.
 * @param calls - Receives every command.
 * @param code - Exit code every command returns.
 * @returns The spawner Layer.
 */
export const recordingSpawner = (calls: Array<SpawnedCommand>, code = 0) =>
  Layer.succeed(
    ChildProcessSpawner.ChildProcessSpawner,
    ChildProcessSpawner.make((command) =>
      Effect.sync(() => {
        if (ChildProcess.isStandardCommand(command))
          calls.push({ command: command.command, args: command.args })
        return finishedHandle(code)
      }),
    ),
  )

/** Node's real process spawner. */
export const realSpawner = NodeChildProcessSpawner.layer.pipe(
  Layer.provide(Layer.merge(NodeFileSystem.layer, NodePath.layer)),
)

/** Installed compiler packages: the pinned 5.5.3 and the 7.x alias from this package's devDependencies. */
export type CompilerPackage = 'typescript' | 'typescript-7'

/**
 * Locate a compiler's `tsc` script. TypeScript 7 does not export `bin/tsc`, so
 * the path is built from the package folder.
 * @param compiler - Installed compiler package.
 * @returns The absolute path of the script.
 */
export const compilerScript = (compiler: CompilerPackage): string =>
  path.join(
    path.dirname(
      createRequire(import.meta.url).resolve(`${compiler}/package.json`),
    ),
    'bin/tsc',
  )

/**
 * Node's real spawner with the verifier's `tsc` replaced by another installed
 * compiler, so `--verify` checks the output with that TypeScript version.
 * @param compiler - Package whose `bin/tsc` runs.
 * @param calls - Receives every command as it was started, after the replacement.
 * @returns The spawner Layer; a command that does not run `tsc` starts unchanged.
 */
export const compilerSpawner = (
  compiler: CompilerPackage,
  calls: Array<SpawnedCommand>,
) =>
  Layer.effect(
    ChildProcessSpawner.ChildProcessSpawner,
    Effect.gen(function* () {
      const node = yield* ChildProcessSpawner.ChildProcessSpawner
      const tsc = compilerScript(compiler)
      return ChildProcessSpawner.make((command) => {
        if (!ChildProcess.isStandardCommand(command)) return node.spawn(command)
        const args = command.args.map((argument) =>
          /[\\/]bin[\\/]tsc$/.test(argument) ? tsc : argument,
        )
        calls.push({ command: command.command, args })
        return node.spawn(
          ChildProcess.make(command.command, args, command.options),
        )
      })
    }),
  ).pipe(Layer.provide(realSpawner))

/** A spawner for which every command is missing, as when it is not on `PATH`. */
export const missingCommandSpawner = Layer.succeed(
  ChildProcessSpawner.ChildProcessSpawner,
  ChildProcessSpawner.make((command) =>
    Effect.fail(
      PlatformError.systemError({
        _tag: 'NotFound',
        module: 'ChildProcess',
        method: 'spawn',
        description: `${ChildProcess.isStandardCommand(command) ? command.command : 'command'}: not found`,
      }),
    ),
  ),
)
