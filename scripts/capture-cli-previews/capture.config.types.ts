/** Types for the capture program's environment options. */

/** Decoded environment options. */
export interface CaptureOptions {
  /** Absolute path of the Chrome or Chromium executable. */
  readonly chromePath: string
  /** A fixed preview port, or `undefined` to pick a free one. */
  readonly previewPort: number | undefined
}
