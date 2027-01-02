/**
 * Option that arranges a generated SDK as a workspace package: source under
 * `src/`, package files at the root and Markdown under `references/sdk/`.
 * `PackageMetadataConfig.structure` holds it; without it the SDK keeps its flat
 * layout. The values come from the monorepo the package is generated into.
 */
export interface SdkPackageStructure {
  /** Whether the API reference pages (`reference/`) are part of the package; `true` when absent. */
  readonly referencePages?: boolean | undefined

  /** Name of the script that checks the package's types, such as `check-types`; no script when absent. */
  readonly typeCheckScript?: string | undefined

  /** TypeScript version or range for `devDependencies`, copied as written; the generator's own when absent. */
  readonly typescriptVersion?: string | undefined
}
