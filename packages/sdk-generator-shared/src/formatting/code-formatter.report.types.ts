/**
 * The diagnostic shape `formatDiagnostics` produces. It has only the fields
 * the generators' `ArtifactDiagnostic` and the CLI's `SpecDiagnostic` share
 * without a workflow phase or a JSON Pointer, because a formatting note is
 * about an output file, not a place in the specification.
 */

/** One formatting note for the run's result. */
export type FormatDiagnostic = {
  /** `FORMAT_SKIPPED_LARGE` or `FORMAT_FAILED`. */
  readonly code: string
  /** `info` for size skips, `warning` for a file that could not be parsed. */
  readonly severity: 'info' | 'warning'
  /** Sentence naming the files and, for a failure, the parser's message. */
  readonly message: string
}
