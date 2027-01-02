/** Types for the package structure of a generated SDK (`packageStructure.ts` and the files beside it). */

/** Conditions of one `exports` entry. */
export interface ExportConditions {
  /** File TypeScript reads. */
  readonly types: string

  /** File an `import` loads. */
  readonly import: string

  /** File every other loader uses. */
  readonly default: string
}

/** `package.json` entries that depend on the package structure. */
export interface PackageEntries {
  /** Source file of the entry point. */
  readonly entrypoint: string

  /** Type file of the entry point. */
  readonly types: string

  /** Folders that belong to the package. */
  readonly files: string[]

  /** Scripts; empty when the repository has no type-check script. */
  readonly scripts: Readonly<Record<string, string>>

  /** Exports beside the entry point. */
  readonly exports: Readonly<Record<string, ExportConditions>>

  /** Development dependencies beside those of the generated tests. */
  readonly devDependencies: Readonly<Record<string, string>>
}
