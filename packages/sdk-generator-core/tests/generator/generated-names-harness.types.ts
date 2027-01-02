/**
 * Types for `generated-names-harness.ts`, which reads the names a generated
 * SDK declares and imports so the naming specs can compare them.
 */
import type { SdkGrouping } from '@specemit/sdk-generator-shared/generator/generate/sdkGrouping.types'
import type {
  OutputLanguage,
  PackageMetadataConfig,
} from '@specemit/sdk-generator-shared/types/config'

/** One generated file: its path relative to the SDK root and its text. */
export interface GeneratedFile {
  /** POSIX path relative to the SDK root, for example `types/tree.ts`. */
  readonly path: string

  /** Complete file text as the generator produced it. */
  readonly content: string
}

/** Generator options a naming spec can set for one run. */
export interface FixtureOptions {
  /** How operations are arranged into resources; the generator's default (`path`) when absent. */
  readonly grouping?: SdkGrouping

  /** List the document's paths in the opposite order before generating; `false` when absent. */
  readonly reversePaths?: boolean

  /** Whether to generate the SDK's own tests; `false` when absent. */
  readonly includeTests?: boolean

  /** Language of the generated source; TypeScript when absent. */
  readonly outputLanguage?: OutputLanguage

  /** Package metadata, such as the name and the structure; the generator's defaults when absent. */
  readonly package?: PackageMetadataConfig
}

/** One name a file takes from another generated file. */
export interface ModuleReference {
  /** Imported or re-exported identifier. */
  readonly name: string

  /** Path of the generated file the module specifier resolves to. */
  readonly target: string
}
