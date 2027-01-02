import type * as Effect from 'effect/Effect'
import type { ArtifactWorkflowError } from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { generateScalarReference } from './scalar'

/** Asset reads are lazy and failures expire immediately in the Layer-owned cache. */
export interface ScalarAssetsServiceShape {
  /**
   * Read for offline reference generation.
   * @param source - Source data or source identity consumed by this operation.
   * @returns A lazy `Effect.Effect<string, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
   */
  readonly read: (
    source: string,
  ) => Effect.Effect<string, ArtifactWorkflowError>
}

/** Options of the offline reference. */
export interface ScalarOptions {
  /**
   * Whether the output has `package.json`, `tsconfig.json`, the server and the
   * README; `true` when absent. A reference inside a monorepo package leaves them
   * out, so that it does not become a workspace package itself.
   */
  readonly projectFiles?: boolean
}

/** Rendering requires injected verification rather than a dependency on core. */
export interface ScalarGenerationServiceShape {
  /**
   * Generate retained by the offline reference generation contract.
   */
  readonly generate: typeof generateScalarReference extends (
    ...args: infer P
  ) => Effect.Effect<infer A, infer E, unknown>
    ? (...args: P) => Effect.Effect<A, E>
    : never
}
