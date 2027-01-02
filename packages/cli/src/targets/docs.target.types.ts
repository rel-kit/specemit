/**
 * Contracts for the `docs` target: its effective options and the service
 * shape the `docs` and `generate` commands call.
 */
import type * as Effect from 'effect/Effect'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import type { SdkGroupBy } from './sdk.schemas'
import type { TargetPlan } from './target.types'

/** Effective options after flag → config → default resolution. */
export type DocsTargetOptions = {
  /** Title of the overview; `undefined` uses the API title. */
  readonly title: string | undefined
  /** How the SDK the pages describe groups its methods; it decides the call paths in the examples. */
  readonly groupBy: typeof SdkGroupBy.Type
  /** Package the examples import the SDK from; `undefined` keeps the default layout's `./index`. */
  readonly packageName?: string | undefined
}

/** Plans the `docs/` folder. */
export type DocsTargetShape = {
  /**
   * Plan the documentation folder.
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
