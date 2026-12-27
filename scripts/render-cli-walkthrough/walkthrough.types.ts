/** Types for the walkthrough render program. */
import type * as Effect from 'effect/Effect'
import type {
  CommandFailed,
  OutputFailed,
} from '../capture-cli-previews/capture.errors'

/** One screenshot shown in the browser scene. */
export interface WalkthroughShot {
  readonly id: string
  readonly label: string
  readonly route: string
  /** Which of the two captures the film shows for this view. */
  readonly theme: 'light' | 'dark'
  /** Path of the copied PNG, relative to the composition folder. */
  readonly src: string
}

/** What the render produced, repository-relative with sizes. */
export interface RenderedFile {
  readonly path: string
  readonly bytes: number
}

/** Renders the walkthrough video and its poster. */
export interface WalkthroughRendererShape {
  /**
   * Copy the captures into the composition, write its data file, render the MP4 and take the poster frame.
   * @returns The two files written; fails with `OutputFailed` when a capture is missing and `CommandFailed` when the renderer fails.
   */
  readonly render: () => Effect.Effect<
    ReadonlyArray<RenderedFile>,
    CommandFailed | OutputFailed
  >
}
