/** Types for the `TempWorkspace` service. */
import type * as Effect from 'effect/Effect'
import type * as Scope from 'effect/Scope'
import type { OutputFailed } from './verify.errors'
import type { Workspace } from './verify.types'

/** Creates and inspects the temporary folders of one verification run. */
export interface TempWorkspaceShape {
  /**
   * Create the temporary root with its `pack/` and empty `project/` folders.
   * @returns The folders; the whole root is removed when the caller's scope closes, after any process started in it has stopped.
   */
  readonly create: () => Effect.Effect<Workspace, OutputFailed, Scope.Scope>

  /**
   * List the reasons the project could resolve packages from somewhere other than its own `node_modules`.
   * @param workspace - The folders to inspect.
   * @param repository - Absolute repository root.
   * @returns One line per problem: the project inside the repository, or an ancestor folder holding a `node_modules` or `package.json`. Empty when isolated.
   */
  readonly isolation: (
    workspace: Workspace,
    repository: string,
  ) => Effect.Effect<ReadonlyArray<string>, OutputFailed>
}
