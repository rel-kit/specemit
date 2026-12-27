/** Types for the `PreviewServer` service. */
import type * as Effect from 'effect/Effect'
import type * as Scope from 'effect/Scope'
import type { CommandFailed, PreviewNotReady } from './capture.errors'
import type { PreviewEndpoint, ProjectPaths } from './capture.types'

/** Runs `specemit preview` for the temporary project. */
export interface PreviewServerShape {
  /**
   * Start `specemit preview` on a free port and wait until it answers.
   * @param paths - The generated project.
   * @param fixedPort - A port to use, or `undefined` to pick a free uncommon one.
   * @returns The endpoint; the server is stopped (SIGINT, then SIGKILL) when the scope closes. Fails with `PreviewNotReady` when it exits first or never answers.
   */
  readonly start: (
    paths: ProjectPaths,
    fixedPort: number | undefined,
  ) => Effect.Effect<
    PreviewEndpoint,
    CommandFailed | PreviewNotReady,
    Scope.Scope
  >
}
