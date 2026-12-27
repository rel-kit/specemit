import type * as Effect from 'effect/Effect'
import type { ChildProcessHandle } from 'effect/process/ChildProcessSpawner'

/** Trusted verification operations, shared by real and deterministic test Layers. */
export interface VerificationHarnessShape {
  /**
   * Allocate a temporary directory in the executable's scope.
   * @param prefix - Fixture-specific temporary basename prefix.
   * @returns A lazy owned directory removed after scoped children have finalized.
   */

  readonly temporaryDirectory: (
    prefix: string,
  ) => Effect.Effect<string, unknown>

  /**
   * Start a persistent fixture server whose process tree belongs to the executable.
   * @param command - Trusted fixed command and arguments.
   * @param cwd - Owned fixture directory.
   * @param env - Explicit additional environment for the fixture, excluding parent secrets.
   * @returns A lazy process handle; the service scope finalizes it on every outcome.
   */

  readonly start: (
    command: readonly string[],
    cwd: string,
    env?: Record<string, string>,
  ) => Effect.Effect<ChildProcessHandle, unknown>

  /**
   * Run a bounded command while draining both output streams and waiting for exit.
   * @param command - Trusted fixed command and arguments.
   * @param cwd - Owned fixture directory.
   * @param timeout - Wall deadline in milliseconds; defaults to 120 seconds.
   * @returns A lazy stdout result or a typed diagnostic failure after process cleanup.
   */

  readonly run: (
    command: readonly string[],
    cwd: string,
    timeout?: number,
  ) => Effect.Effect<string, unknown>
}
