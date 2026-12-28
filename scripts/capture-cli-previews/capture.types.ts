/**
 * Shared types for the CLI preview capture program: the views it
 * photographs, the fixed capture settings, the paths of the temporary project,
 * and the JSON shapes the browser protocol client sends. Pure declarations;
 * the services in this folder import them and nothing here runs.
 */

/** Stable id of one captured `specemit preview` page, also the file name stem. */
export type ViewId =
  | 'docs'
  | 'operation'
  | 'api-reference'
  | 'scalar'
  | 'mcp'
  | 'postman'

/** One preview view and where its captures are published. */
export interface PreviewView {
  /** Stable id and file name stem (`<id>.png`). */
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
  /** Viewport width in CSS pixels. */
  readonly width: number
  /** Viewport height in CSS pixels. */
  readonly height: number
  /** Image pixels per CSS pixel. */
  readonly deviceScaleFactor: number
}

/** One finished PNG, before it is written. */
export interface CapturedImage {
  /** The view it shows, which decides where it is published. */
  readonly view: PreviewView
  /** File name such as `docs.png`. */
  readonly fileName: string
  /** The PNG file. */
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
  /** Port it listens on. */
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
