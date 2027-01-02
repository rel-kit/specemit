/**
 * Input of `runTargets`: what a single-target command hands to the shared
 * load → plan → commit flow.
 */
import type * as Effect from 'effect/Effect'
import type * as Option from 'effect/Option'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { LayoutOptions } from '../layout/run-layout.types'
import type { TargetNameValue } from '../services/config-file.types'
import type {
  McpTargetOptions,
  SdkTargetOptions,
  TargetPlan,
  TargetRun,
} from '../targets'
import type { CommandContext } from './context.types'

/** One single-target command run. */
export type RunTargetsInput = {
  /** Command path for the result, such as `sdk` or `postman`. */
  readonly command: string
  /** The targets `plan` returns. */
  readonly targets: ReadonlyArray<TargetNameValue>
  /** What is being generated, for the progress line. */
  readonly label: string
  /** The command's `<spec>` argument. */
  readonly spec: Option.Option<string>
  /** Shared flags, config and load options. */
  readonly context: CommandContext
  /** SDK options with the command's flags; the configuration's when absent. */
  readonly sdk?: SdkTargetOptions
  /** MCP options with the command's flags; the configuration's when absent. */
  readonly mcp?: McpTargetOptions
  /**
   * Plan the target(s) from the loaded specification.
   * @param canonical - The one normalized document.
   * @param run - Run switches such as `--verify`.
   * @param layout - Options the layout adds to each target's own.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    run: TargetRun,
    layout: LayoutOptions,
  ) => Effect.Effect<ReadonlyArray<TargetPlan>, TargetFailed>
}
