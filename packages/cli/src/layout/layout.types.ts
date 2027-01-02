/**
 * Types for where generated output goes. The default layout gives every target
 * its own folder below the output folder; the monorepo layout makes the output
 * folder the SDK package and gives the MCP server a package of its own.
 */

/** Value of `layout` in the configuration and the manifest. */
export type LayoutName = 'monorepo'

/** How the targets of one run are laid out. */
export type OutputLayout =
  /** Every target in `<out>/<target>/`. */
  | { readonly kind: 'separate' }
  /** The output folder is the SDK package. */
  | {
      readonly kind: 'monorepo'
      /** MCP package folder as configured; absent when `mcp` is not set up. */
      readonly mcpOut: string | undefined
    }

/** Where one target goes. */
export type TargetPlace = {
  /** Folder that holds the manifest, as the user gave it. */
  readonly root: string
  /** Folder below `root` that the manifest's paths for the target are relative to; empty for `root` itself. */
  readonly folder: string
  /** Put before each of the target's own paths; empty or ending in `/`. */
  readonly prefix: string
}
