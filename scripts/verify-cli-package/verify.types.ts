/** Shared types of the package verification. */

/** The runtimes that launch the packed CLI. */
export type RuntimeName = 'node' | 'bun'

/** A specification the CLI is run against. */
export interface Fixture {
  /** Short name used in folders and in check names. */
  readonly id: string
  /** Path relative to the repository root. */
  readonly path: string
}

/** The folders of one verification run, all under one temporary root. */
export interface Workspace {
  /** The temporary root, outside any `node_modules` resolution. */
  readonly root: string
  /** Where `npm pack` writes the tarball. */
  readonly pack: string
  /** The empty project the tarball is installed into and the CLI runs in. */
  readonly project: string
}

/** What `npm pack` reported about the tarball. */
export interface PackReport {
  /** Absolute path of the tarball. */
  readonly tarball: string
  /** The package name and version, as `name@version`. */
  readonly id: string
  /** Every path inside the tarball. */
  readonly files: ReadonlyArray<string>
  /** Tarball size in bytes. */
  readonly bytes: number
}
