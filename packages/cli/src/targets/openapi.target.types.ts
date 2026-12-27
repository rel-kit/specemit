/**
 * Contracts for the `openapi` target: its effective options and the service
 * shape `specemit convert` calls.
 */
import type * as Effect from 'effect/Effect'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { OpenApiFormatValue } from '../services/config-file.types'
import type { TargetPlan } from './target.types'

/** Effective options after flag → config → default resolution. */
export type OpenApiTargetOptions = {
  /** Which serializations to write. */
  readonly format: OpenApiFormatValue
  /** Whether to add `x-specemit-provenance`. */
  readonly provenance: boolean
}

/** Plans the `openapi/` folder. */
export type OpenApiTargetShape = {
  /**
   * Plan `openapi.json` and/or `openapi.yaml`.
   * @param canonical - Canonical specification.
   * @param options - Effective options.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    options: OpenApiTargetOptions,
  ) => Effect.Effect<TargetPlan, TargetFailed>
}
