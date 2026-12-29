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
  type TargetPlan,
  type TargetRun,
} from '../targets'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type {
  SpecemitConfig,
  TargetNameValue,
} from '../services/config-file.types'
import {
  resolveDocsOptions,
  resolveMcpOptions,
  resolvePostmanOptions,
  resolveScalarOptions,
  resolveSdkOptions,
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
 * @param packageName - SDK package name answered interactively, if any.
 * @param noFormat - Whether `--no-format` was passed; it turns the SDK's own `format` option into `none`.
 * @returns A planner per target, bound to the target services in context.
 */
export const makePlanners = Effect.fn('cli.generate.planners')(function* (
  config: SpecemitConfig,
  packageName: string | undefined,
  noFormat: boolean,
) {
  const sdk = yield* SdkTarget
  const docs = yield* DocsTarget
  const scalar = yield* ScalarTarget
  const postman = yield* PostmanTarget
  const mcp = yield* McpTarget
  const openapi = yield* OpenApiTarget
  const sdkOptions = resolveSdkOptions({ packageName }, config, noFormat)
  return {
    sdk: (canonical, run) => sdk.plan(canonical, sdkOptions, run),
    docs: (canonical) => docs.plan(canonical, resolveDocsOptions({}, config)),
    scalar: (canonical, run) =>
      scalar.plan(canonical, resolveScalarOptions({}, config), run),
    postman: (canonical) =>
      postman.plan(canonical, resolvePostmanOptions({}, config)),
    mcp: (canonical, run) =>
      mcp.plan(canonical, resolveMcpOptions({}, config), run),
    openapi: (canonical) =>
      openapi.plan(canonical, {
        format: config.openapi?.format ?? 'both',
        provenance: config.openapi?.provenance ?? false,
      }),
  } satisfies Planners
})
