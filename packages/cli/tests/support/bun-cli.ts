/**
 * Runs the CLI from source under Bun as a child process, for the specs whose
 * defect only shows on Bun (module resolution, `Bun.serve` bind failures) or
 * that check what the process itself writes to stdout and stderr.
 * `bunCli` starts a long-running command in a scope that stops it with
 * SIGTERM; `bunCliRun` runs one to completion and returns its exit code and
 * output.
 */
import * as Effect from 'effect/Effect'
import { spawn, type ChildProcess } from 'node:child_process'
import { fileURLToPath } from 'node:url'

/** The CLI entry point, run from source by Bun. */
const bin = fileURLToPath(new URL('../../src/bin.ts', import.meta.url))

/** A finished Bun run. */
export type BunRun = {
  /** Exit code (`-1` when a signal ended it). */
  readonly code: number
  /** Everything written to stdout. */
  readonly stdout: string
  /** Everything written to stderr. */
  readonly stderr: string
}

/**
 * Start `bun src/bin.ts <args>`.
 * @param cwd - Working directory.
 * @param args - CLI arguments.
 * @param pathPrefix - Folder put first on `PATH`, if any.
 * @returns The child and the buffers its output is collected into.
 */
const start = (
  cwd: string,
  args: ReadonlyArray<string>,
  pathPrefix?: string,
) => {
  const PATH = pathPrefix
    ? `${pathPrefix}:${process.env.PATH}`
    : process.env.PATH
  const child = spawn('bun', [bin, ...args], {
    cwd,
    env: { ...process.env, PATH },
  })
  const stdout: Array<string> = []
  const stderr: Array<string> = []
  child.stdout.on('data', (chunk) => stdout.push(String(chunk)))
  child.stderr.on('data', (chunk) => stderr.push(String(chunk)))
  return { child, stdout, stderr }
}

/**
 * Send SIGTERM and wait for the process to exit.
 * @param child - A running child.
 * @returns A lazy stop.
 */
export const stopChild = (child: ChildProcess) =>
  Effect.callback<void>((resume) => {
    if (child.exitCode !== null || child.signalCode !== null)
      return resume(Effect.void)
    child.once('exit', () => resume(Effect.void))
    child.kill('SIGTERM')
  })

/**
 * Start a long-running command, stopped with SIGTERM when the scope closes.
 * @param cwd - Working directory.
 * @param args - CLI arguments.
 * @param pathPrefix - Folder put first on `PATH`, if any.
 * @returns The child and its collected stderr; needs a `Scope`.
 */
export const bunCli = (
  cwd: string,
  args: ReadonlyArray<string>,
  pathPrefix?: string,
) =>
  Effect.acquireRelease(
    Effect.sync(() => start(cwd, args, pathPrefix)),
    ({ child }) => stopChild(child),
  )

/**
 * Run a command to completion.
 * @param cwd - Working directory.
 * @param args - CLI arguments.
 * @returns Its exit code and output.
 */
export const bunCliRun = (cwd: string, args: ReadonlyArray<string>) =>
  Effect.callback<BunRun>((resume) => {
    const run = start(cwd, args)
    run.child.once('close', (code) =>
      resume(
        Effect.succeed({
          code: code ?? -1,
          stdout: run.stdout.join(''),
          stderr: run.stderr.join(''),
        }),
      ),
    )
  })
