/** Types for `toc-path.ts`: the measured headings and the line drawn beside them. */

/** One heading's segment of the line. */
export type TocSegment = {
  readonly id: string
  readonly top: number
  readonly bottom: number
  /** Distance along the path where the segment ends. */
  readonly lineEnd: number
}

/** The whole line. */
export type TocPath = {
  readonly d: string
  readonly width: number
  readonly height: number
  readonly segments: ReadonlyArray<TocSegment>
}

/** A heading's box, relative to the list. */
export type Measured = Omit<TocSegment, 'lineEnd'> & { readonly x: number }
