/**
 * Resolves SDK, MCP and Scalar generator assets (templates and bundled files)
 * to absolute paths. `AssetLocator` is a context reference whose default, also
 * exposed as `AssetLocator.layer`, applies each owner's existing lookup
 * (`import.meta.url`-relative folders and package resolution), so callers that
 * provide nothing keep today's behaviour. `AssetLocator.fromRoot(dir)` reads
 * every asset from `<dir>/<family>/<path>` instead, which lets a bundled
 * package ship its own copy; it checks existence through the platform
 * `FileSystem` captured when the Layer is built. Both report a missing asset
 * as `ArtifactWorkflowError` with code `ASSET_MISSING`.
 */
import type { AssetLocatorShape, AssetReference } from './asset-locator.types'
export type {
  AssetFamily,
  AssetLocatorShape,
  AssetReference,
} from './asset-locator.types'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { observeOperation } from './observability'
import {
  workflowFailure,
  type ArtifactWorkflowError,
} from './generator/artifact-workflows/core'

/**
 * Build the stable missing-asset failure.
 * @param asset - The asset that could not be found; its family and path are named in the message.
 * @param location - Where the lookup looked, phrased to complete the sentence.
 * @returns An `ArtifactWorkflowError` with code `ASSET_MISSING`, phase `assets` and status 500 (an installation defect, not bad input).
 */
const assetMissing = (
  asset: AssetReference,
  location: string,
): ArtifactWorkflowError =>
  workflowFailure(
    'ASSET_MISSING',
    'assets',
    `Generator asset "${asset.family}/${asset.path}" is missing ${location}.`,
    undefined,
    500,
  )

/**
 * Apply the owner's existing lookup, translating a thrown resolution failure once.
 * @param asset - Requested asset whose `defaultLocation` is evaluated lazily.
 * @returns A lazy absolute path, or `ASSET_MISSING` when the lookup throws.
 */
const locateDefault = Effect.fn('AssetLocator.locateDefault')(
  (asset: AssetReference) =>
    observeOperation(
      'AssetLocator.locate',
      Effect.try({
        try: () => asset.defaultLocation(),
        catch: () => assetMissing(asset, 'from its installed package'),
      }),
      'Debug',
    ),
)

/** Today's lookups: every asset resolves through its owner's default location. */
const defaultAssetLocator: AssetLocatorShape = { locate: locateDefault }

/**
 * Build a locator that reads every asset from one caller-supplied root.
 * @param root - Directory holding `sdk/`, `mcp/` and `scalar/` asset folders; resolved against the process working directory when relative.
 * @returns A lazy constructor that captures the platform `FileSystem` and `Path`; it performs no I/O until `locate` runs.
 */
const makeRootLocator = (root: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const base = path.resolve(root)

    /**
     * Resolve one asset beneath the root and confirm it exists.
     * @param asset - Requested asset; its `defaultLocation` is never evaluated.
     * @returns A lazy absolute path, or `ASSET_MISSING` naming the asset and root when it is absent or unreadable.
     */
    const locate = Effect.fn('AssetLocator.locateFromRoot')((
      asset: AssetReference,
    ) => {
      const filename = path.join(base, asset.family, asset.path)
      const missing = assetMissing(asset, `from asset root ${base}`)
      return observeOperation(
        'AssetLocator.locate',
        fs.exists(filename).pipe(
          Effect.mapError(() => missing),
          Effect.flatMap((exists) =>
            exists ? Effect.succeed(filename) : Effect.fail(missing),
          ),
        ),
        'Debug',
      )
    })

    return { locate } satisfies AssetLocatorShape
  })

/**
 * Where generator templates and bundled assets live.
 * @remarks A `Context.Reference`: generators read it without adding a requirement, and the default keeps the pre-existing lookups. Generators capture it when their Layer is built (SDK templates, MCP templates) or per call (Scalar), so provide an override around those Layers or calls.
 */
export class AssetLocator extends Context.Reference<AssetLocatorShape>(
  '@specemit/AssetLocator',
  { defaultValue: () => defaultAssetLocator },
) {
  /** Explicitly provide today's lookups; equivalent to providing nothing. */
  static readonly layer: Layer.Layer<never> = Layer.succeed(
    this,
    defaultAssetLocator,
  )

  /**
   * Read every asset from `<root>/<family>/<path>`.
   * @param root - Directory containing the `sdk`, `mcp` and `scalar` asset folders.
   * @returns A Layer overriding the locator; it needs the platform `FileSystem` and `Path` services.
   */
  static readonly fromRoot = (
    root: string,
  ): Layer.Layer<never, never, FileSystem.FileSystem | Path.Path> =>
    Layer.effect(this, makeRootLocator(root))
}
