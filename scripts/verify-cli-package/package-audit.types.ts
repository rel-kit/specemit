/** Types for the package audit rules and the `PackageAudit` service. */
import type * as Effect from 'effect/Effect'
import type { OutputFailed } from './verify.errors'
import type { PackReport } from './verify.types'

/** The fields of the packed `package.json` the audit reads. */
export interface PackageManifest {
  readonly name: string
  readonly version: string
  readonly private?: boolean | undefined
  readonly bin?: Readonly<Record<string, string>> | undefined
  readonly exports?:
    | Readonly<Record<string, string | Readonly<Record<string, string>>>>
    | undefined
  readonly dependencies?: Readonly<Record<string, string>> | undefined
  readonly optionalDependencies?: Readonly<Record<string, string>> | undefined
  readonly peerDependencies?: Readonly<Record<string, string>> | undefined
}

/** Audits the tarball's contents and the imports of its built files. */
export interface PackageAuditShape {
  /**
   * Check the tarball's file list and its `package.json`.
   * @param report - What `npm pack` reported.
   * @param installed - Folder the package was installed into (`node_modules/specemit`).
   * @returns One line per problem: a missing required file, a forbidden path, a workspace-only specifier or a bad `bin` or `exports` target. Empty when clean.
   */
  readonly contents: (
    report: PackReport,
    installed: string,
  ) => Effect.Effect<ReadonlyArray<string>, OutputFailed>

  /**
   * Check that every third-party import in `dist` names a declared dependency.
   * @param installed - Folder the package was installed into.
   * @returns One line per import that is not a Node built-in, a relative path or a declared dependency (including any `@specemit/*` package that was not inlined). Empty when clean.
   */
  readonly imports: (
    installed: string,
  ) => Effect.Effect<ReadonlyArray<string>, OutputFailed>
}
