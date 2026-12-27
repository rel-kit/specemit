/** Types for the `CaptureOutput` service. */
import type * as Effect from 'effect/Effect'
import type { OutputFailed } from './capture.errors'
import type { CapturedImage } from './capture.types'

/** What happened to one published file. */
export interface PublishedFile {
  /** Repository-relative path. */
  readonly path: string
  /** `written` when the bytes changed or the file was new, `unchanged` otherwise. */
  readonly status: 'written' | 'unchanged'
  readonly bytes: number
  /** Lowercase hex SHA-256 of the file, for comparing runs. */
  readonly sha256: string
}

/** Publishes captures into the two sites' public folders. */
export interface CaptureOutputShape {
  /**
   * Write each capture to `apps/docs/public/cli-preview/` and, for the views the guide shows, `apps/guide/public/cli-preview/`.
   * @param repository - Absolute repository root.
   * @param images - Captures to publish.
   * @returns One record per file written or left unchanged; fails with `OutputFailed` when a folder or file cannot be written.
   */
  readonly publish: (
    repository: string,
    images: ReadonlyArray<CapturedImage>,
  ) => Effect.Effect<ReadonlyArray<PublishedFile>, OutputFailed>
}
