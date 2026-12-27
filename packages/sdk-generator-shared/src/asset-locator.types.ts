/**
 * Contracts for `AssetLocator`: which generator asset a caller needs and the
 * service shape that answers where it lives on disk. The SDK template service,
 * the MCP template cache and the Scalar renderer build `AssetReference` values;
 * the locator layers in `asset-locator.service.ts` resolve them.
 */
import type * as Effect from 'effect/Effect'
import type { ArtifactWorkflowError } from './generator/artifact-workflows/core'

/**
 * Asset family; each family is one sub-folder of a relocated asset root
 * (`<root>/sdk`, `<root>/mcp`, `<root>/scalar`).
 */
export type AssetFamily = 'sdk' | 'mcp' | 'scalar'

/** One generator asset requested by its owning generator. */
export interface AssetReference {
  /** Owning generator family, selecting the sub-folder of a relocated root. */
  readonly family: AssetFamily

  /**
   * Relative path inside the family folder, with `/` separators and no `..`
   * segments, for example `core/request.hbs` or `index.html`.
   */
  readonly path: string

  /**
   * The owner's existing lookup for this asset, evaluated only by the default
   * locator. It may throw when the owning package or dependency cannot be
   * resolved; the default locator turns that into `ArtifactWorkflowError`.
   */
  readonly defaultLocation: () => string
}

/** Answers where a generator asset lives on disk. */
export interface AssetLocatorShape {
  /**
   * Resolve one asset to an absolute file path.
   * @param asset - The requested asset and its owner's default lookup.
   * @returns A lazy absolute path; fails with `ArtifactWorkflowError` (`ASSET_MISSING`) naming `family/path` when the asset cannot be found.
   */
  readonly locate: (
    asset: AssetReference,
  ) => Effect.Effect<string, ArtifactWorkflowError>
}
