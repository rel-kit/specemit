/**
 * Input of `runTargets`: what a single-target command hands to the shared
 * load → plan → commit flow.
 */
import type * as Effect from 'effect/Effect'
import type * as Option from 'effect/Option'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { TargetPlan, TargetRun } from '../targets'
import type { CommandContext } from './context.types'

/** One single-target command run. */
export type RunTargetsInput = {
  /** Command path for the result, such as `sdk` or `postman`. */
  readonly command: string
  /** What is being generated, for the progress line. */
  readonly label: string
  /** The command's `<spec>` argument. */
  readonly spec: Option.Option<string>
  /** Shared flags, config and load options. */
  readonly context: CommandContext
  /**
   * Plan the target(s) from the loaded specification.
   * @param canonical - The one normalized document.
   * @param run - Run switches such as `--verify`.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    run: TargetRun,
  ) => Effect.Effect<ReadonlyArray<TargetPlan>, TargetFailed>
}
