/**
 * Types for the preview's site engine: the install command for the project's
 * package manager.
 */

/** A command that installs Blume as a dev dependency. */
export type InstallCommand = {
  /** Executable: `npm`, `bun`, `pnpm` or `yarn`. */
  readonly command: string
  /** Arguments, ending with `blume@<range>`. */
  readonly args: ReadonlyArray<string>
  /** The whole command as the user would type it. */
  readonly display: string
}
