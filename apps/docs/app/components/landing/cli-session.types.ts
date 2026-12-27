/**
 * Types for the transcribed interactive session in `cli-session.ts`, which the
 * hero's terminal block renders as Clack draws it: a rail with one marker per
 * finished step, the summary box, and the closing line.
 */

/** A line inside the summary box. */
export interface SessionNoteLine {
  /** The characters, exactly as the terminal shows them (an elision is `…`). */
  readonly text: string
  /** `strong` for the folder and manifest lines, `muted` for file lines. */
  readonly tone: 'strong' | 'muted'
}

/** One item on the session's rail, top to bottom. */
export type SessionItem =
  /** The intro line Clack opens with (`┌`). */
  | { readonly kind: 'intro'; readonly text: string }
  /** A finished step (`◇`): a prompt with its answer, or a spinner label. */
  | { readonly kind: 'step'; readonly text: string; readonly answer?: string }
  /** The boxed result note, titled with the command name. */
  | {
      readonly kind: 'note'
      readonly title: string
      readonly lines: ReadonlyArray<SessionNoteLine>
    }
  /** The outro line Clack closes with (`└`). */
  | { readonly kind: 'outro'; readonly text: string }
