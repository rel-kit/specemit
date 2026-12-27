/**
 * Contracts for the `scalar` target: its effective options and the service
 * shape `specemit scalar` and `generate` call.
 */
import type * as Effect from 'effect/Effect'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { TargetPlan, TargetRun } from './target.types'

/** Effective Scalar options recorded in the manifest. */
export type ScalarTargetOptions = {
  /** Whether `server.ts` is part of the output. */
  readonly server: boolean
}

/** Plans the `scalar/` folder. */
export type ScalarTargetShape = {
  /**
   * Render the offline Scalar reference and plan its files.
   * @param canonical - Canonical specification.
   * @param options - Effective options.
   * @param run - Run switches such as `--verify`.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    options: ScalarTargetOptions,
    run: TargetRun,
  ) => Effect.Effect<TargetPlan, TargetFailed>
}
