/**
 * Shared types for the CLI preview capture program: the views and themes it
 * photographs, the fixed capture settings, the paths of the temporary project,
 * and the JSON shapes the browser protocol client sends. Pure declarations;
 * the services in this folder import them and nothing here runs.
 */

/** Appearance a capture is taken in; Blume follows `prefers-color-scheme`. */
export type PreviewTheme = 'light' | 'dark'

/** Stable id of one `specemit preview` view, also the file name stem. */
export type ViewId =
  | 'docs'
  | 'sdk'
  | 'api-reference'
  | 'scalar'
  | 'mcp'
  | 'postman'

/** One preview view and where its captures are published. */
export interface PreviewView {
  /** Stable id and file name stem (`<id>-light.png`, `<id>-dark.png`). */
  readonly id: ViewId
  /** Route on the preview server. */
  readonly route: string
  /** Whether a guide page also shows this view. */
  readonly inGuide: boolean
  /** The view embeds the Scalar reference in an iframe that must finish rendering. */
  readonly embedsScalar: boolean
}

/** Viewport and pixel density every capture uses. */
export interface CaptureSettings {
  readonly width: number
  readonly height: number
  readonly deviceScaleFactor: number
}

/** One finished PNG, before it is written. */
export interface CapturedImage {
  readonly view: PreviewView
  readonly theme: PreviewTheme
  /** File name such as `docs-dark.png`. */
  readonly fileName: string
  readonly bytes: Uint8Array
}

/** Absolute locations of the temporary project the preview serves. */
export interface ProjectPaths {
  /** Repository root. */
  readonly repository: string
  /** Temporary project folder, removed when the scope closes. */
  readonly project: string
  /** Folder holding the generated output and its manifest. */
  readonly output: string
}

/** A running preview server. */
export interface PreviewEndpoint {
  /** Origin without a trailing slash, such as `http://localhost:47213`. */
  readonly origin: string
  readonly port: number
}

/** A JSON value as the DevTools protocol exchanges it. */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<JsonValue>
  | { readonly [key: string]: JsonValue }

/** Parameters of one DevTools protocol command. */
export type CdpParams = { readonly [key: string]: JsonValue }
