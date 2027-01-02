/**
 * Contracts for the `sdk` target: its options as the CLI resolves them (flag →
 * config → default) and the service shape `specemit sdk` and `generate` call.
 */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as Path from 'effect/Path'
import type { SdkPackageStructure } from '@specemit/sdk-generator-shared/types/packageStructure'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { TargetFailed } from '../errors'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import type {
  SdkClient,
  SdkFormat,
  SdkGroupBy,
  SdkLanguage,
} from './sdk.schemas'
import type { TargetPlan, TargetRun } from './target.types'

/** Effective SDK options recorded in the manifest. */
export type SdkTargetOptions = {
  /** HTTP client. */
  readonly client: typeof SdkClient.Type
  /** Output language. */
  readonly language: typeof SdkLanguage.Type
  /** Package name; when absent the target derives one from the API title and records it. */
  readonly packageName?: string | undefined
  /** Whether tests are generated. */
  readonly tests: boolean
  /** Formatter, or `none`. */
  readonly format: typeof SdkFormat.Type
  /** How methods are grouped into resources: by `path` or by first `tag`. The manifest records it only when it is `tag`. */
  readonly groupBy: typeof SdkGroupBy.Type
  /** Arranges the SDK as a monorepo package; absent in the default layout. Not recorded, since it follows from the repository. */
  readonly structure?: SdkPackageStructure | undefined
  /** Whether the package gets a `.prettierrc` with the options its files are formatted with; only applies with `structure` and the `prettier` format. */
  readonly prettierConfig?: boolean | undefined
}

/** Plans the `sdk/` folder. */
export type SdkTargetShape = {
  /**
   * Generate the SDK in memory and plan its files.
   * @param canonical - Canonical specification.
   * @param options - Effective options.
   * @param run - Run-level switches such as `--verify`.
   */
  readonly plan: (
    canonical: CanonicalOpenApi,
    options: SdkTargetOptions,
    run: TargetRun,
  ) => Effect.Effect<TargetPlan, TargetFailed>
}

/** Services the SDK target captures when its Layer is built. */
export type SdkDependencies = {
  /** Generator Layers bound to the platform. */
  readonly runtime: GeneratorRuntimeShape
  /** Platform file system, used by `--format biome` to format in a temporary folder. */
  readonly fs: FileSystem.FileSystem
  /** Platform path service. */
  readonly path: Path.Path
}
