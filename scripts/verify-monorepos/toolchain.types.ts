/** Types for the package managers in `toolchain.ts`. */

/** A package manager that is ready to use. */
export type Toolchain = {
  /** Absolute path of its command. */
  readonly command: string
  /** Added to the inherited environment of every command. */
  readonly env: Readonly<Record<string, string>>
}
