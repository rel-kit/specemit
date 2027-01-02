/**
 * The targets `specemit generate` can plan, each as a function from the one
 * canonical specification to its `TargetPlan`. A target's options come from
 * the config's block for it and the defaults in `target-options.ts` (generate
 * has no per-target flags; use the target's own command for those). Adding a
 * target to `generate` means adding its entry here; a target without one is
 * a usage error rather than a silent skip.
 */
import * as Effect from 'effect/Effect'
import {
  DocsTarget,
  McpTarget,
  OpenApiTarget,
  PostmanTarget,
  ScalarTarget,
  SdkTarget,
  type SdkTargetOptions,
  type TargetPlan,
  type TargetRun,
} from '../targets'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { UsageError, type TargetFailed } from '../errors'
import type { LayoutOptions } from '../layout/run-layout.types'
import type {
  SpecemitConfig,
  TargetNameValue,
} from '../services/config-file.types'
import {
  resolveDocsOptions,
  resolveMcpOptions,
  resolvePostmanOptions,
  resolveScalarOptions,
} from './target-options'

/** Targets `generate` can plan, in the order they are offered and written. */
export const generatableTargets = [
  'sdk',
  'docs',
  'scalar',
  'postman',
  'mcp',
  'openapi',
] as const satisfies ReadonlyArray<TargetNameValue>

/** Plans one target from the shared canonical document. */
export type PlanTarget = (
  canonical: CanonicalOpenApi,
  run: TargetRun,
) => Effect.Effect<TargetPlan, TargetFailed>

/** One planner per generatable target. */
export type Planners = Readonly<
  Record<(typeof generatableTargets)[number], PlanTarget>
>

/**
 * Build the planners for one run.
 * @param config - The loaded configuration.
 * @param sdkOptions - Effective SDK options, with the package name answered interactively, if any.
 * @param layout - Options the layout adds to each target's own.
 * @returns A planner per target, bound to the target services in context.
 */
export const makePlanners = Effect.fn('cli.generate.planners')(function* (
  config: SpecemitConfig,
  sdkOptions: SdkTargetOptions,
  layout: LayoutOptions,
) {
  const sdk = yield* SdkTarget
  const docs = yield* DocsTarget
  const scalar = yield* ScalarTarget
  const postman = yield* PostmanTarget
  const mcp = yield* McpTarget
  const openapi = yield* OpenApiTarget
  return {
    sdk: (canonical, run) =>
      sdk.plan(canonical, { ...sdkOptions, ...layout.sdk }, run),
    docs: (canonical) =>
      docs.plan(canonical, {
        ...resolveDocsOptions({}, config),
        ...layout.docs,
      }),
    scalar: (canonical, run) =>
      scalar.plan(
        canonical,
        { ...resolveScalarOptions({}, config), ...layout.scalar },
        run,
      ),
    postman: (canonical) =>
      postman.plan(canonical, resolvePostmanOptions({}, config)),
    mcp: (canonical, run) =>
      mcp.plan(
        canonical,
        { ...resolveMcpOptions({}, config), ...layout.mcp },
        run,
      ),
    openapi: (canonical) =>
      openapi.plan(canonical, {
        format: config.openapi?.format ?? 'both',
        provenance: config.openapi?.provenance ?? false,
      }),
  } satisfies Planners
})

/** Names of the targets with a planner. */
const plannable = new Set<string>(generatableTargets)

/**
 * Whether a target has a planner.
 * @param name - Target name.
 * @returns `true` for the targets in `generatableTargets`.
 */
const isPlannable = (name: TargetNameValue): name is keyof Planners =>
  plannable.has(name)

/**
 * Reject targets `generate` cannot plan yet.
 * @param targets - Selected targets.
 * @returns The same targets typed as plannable; `UsageError` (exit 2) naming the rest.
 */
export const assertPlannable = Effect.fn('cli.generate.assertPlannable')(
  function* (targets: ReadonlyArray<TargetNameValue>) {
    const missing = targets.filter((name) => !isPlannable(name))
    if (missing.length > 0)
      return yield* new UsageError({
        detail: `The ${missing.join(', ')} target is not available in generate yet. Use one of: ${generatableTargets.join(', ')}.`,
      })
    return targets.filter(isPlannable)
  },
)
