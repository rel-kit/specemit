/**
 * Types for the recorded command output in `cli-output.ts`, which the
 * quick-start and outputs sections print.
 */

/** One printed line and how it is coloured. */
export interface OutputLine {
  /** The characters, exactly as the terminal shows them (an elision is `…`). */
  readonly text: string
  /** `strong` for results, `change` for `~` and success lines, `muted` for the rest. */
  readonly tone: 'strong' | 'change' | 'muted'
}

/** The runs the page shows. */
export type RecordedRun = 'inspect' | 'generate' | 'dryRun' | 'mcpServe'
