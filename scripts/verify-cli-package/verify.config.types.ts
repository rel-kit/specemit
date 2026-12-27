/** Types for the package verification's environment options. */

/** Decoded environment options. */
export interface VerifyOptions {
  /** Executable that runs the packed CLI under Node. */
  readonly nodeCommand: string
  /** Executable that runs the packed CLI under Bun. */
  readonly bunCommand: string
  /** Skip `bun run --cwd packages/cli build` and pack the existing `dist/`. */
  readonly skipBuild: boolean
  /** npm registry for the install, or `undefined` for npm's own configuration. */
  readonly registry: string | undefined
  /** `PATH` without the repository's own `node_modules/.bin` folders. */
  readonly isolatedPath: string
}
