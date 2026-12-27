/**
 * Contracts for the `docs` target: its effective options and the service
 * shape the `docs` and `generate` commands call.
 */
import type * as Effect from 'effect/Effect'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import type { TargetPlan } from './target.types'

/** Effective options after flag → config → default resolution. */
export type DocsTargetOptions = {
  /** Site and overview title; `undefined` uses the API title. */
  readonly title: string | undefined
  /** Route segment for `blume.config.ts` `basePath`; `undefined` mounts at the root. */
  readonly basePath: string | undefined
  /** Whether to write `blume.config.ts`. */
  readonly blumeConfig: boolean
}

/** Plans the `docs/` folder. */
export type DocsTargetShape = {
  /**
   * Plan the Blume documentation folder.
   * @param canonical - Canonical specification.
   * @param options - Effective options.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    options: DocsTargetOptions,
  ) => Effect.Effect<TargetPlan, TargetFailed>
}

/** Services the target captures when its Layer is built. */
export type DocsDependencies = {
  /** Generator Layers bound to the running platform. */
  readonly runtime: GeneratorRuntimeShape
}
