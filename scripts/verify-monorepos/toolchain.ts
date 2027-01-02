/**
 * Provides the pinned package manager of a kind. It is installed with npm into
 * a folder of its own, outside the project, and put first on `PATH`, so the
 * install that `init` runs uses it too. Nothing is installed globally.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import { CommandRunner } from '../verify-cli-package/command-runner.service'
import type { MonorepoKind } from './kinds.types'
import type { Toolchain } from './toolchain.types'

/** Keeps the tools quiet, local and out of their CI behavior, such as installs that are frozen by default. */
const quiet = {
  CI: 'false',
  DO_NOT_TRACK: '1',
  NX_DAEMON: 'false',
  NX_NO_CLOUD: 'true',
  NX_TUI: 'false',
  TURBO_TELEMETRY_DISABLED: '1',
  YARN_ENABLE_TELEMETRY: '0',
}

/**
 * Install the package manager of a kind.
 * @param kind - Kind of monorepo.
 * @param folder - Existing empty folder outside the project.
 * @returns Its command and the environment every command of the project gets; `CommandFailed` when npm cannot install it.
 */
export const prepareToolchain = Effect.fn('Monorepos.toolchain')(function* (
  { manager }: MonorepoKind,
  folder: string,
) {
  const runner = yield* CommandRunner
  const inherited = process.env['PATH'] ?? ''
  if (manager.package === undefined) {
    const bin = path.dirname(process.execPath)
    return {
      command: process.execPath,
      env: { ...quiet, PATH: `${bin}:${inherited}` },
    } satisfies Toolchain
  }
  yield* runner.succeed({
    command: 'npm',
    args: ['install', '--prefix', folder, '--no-audit', '--no-fund'].concat(
      manager.package,
    ),
    cwd: folder,
    timeoutMs: 300_000,
  })
  const bin = path.join(folder, 'node_modules', '.bin')
  return {
    command: path.join(bin, manager.command),
    env: { ...quiet, PATH: `${bin}:${inherited}` },
  } satisfies Toolchain
})
