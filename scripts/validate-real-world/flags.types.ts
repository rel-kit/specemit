/**
 * Types of the command-line flags of `bun run test:real-world`. `RunFlags`
 * is the decoded record every service reads through `RunSettings`; the
 * handler types describe the two kinds of flag the parser in `flags.ts`
 * knows: a switch that takes no value and a flag that consumes the next
 * argument.
 */
import type * as Effect from 'effect/Effect'
import type { EntryFilter } from './corpus.types'
import type { FlagsInvalid } from './validate.errors'

/** The decoded flags of one run. */
export interface RunFlags extends EntryFilter {
  /** Make the live smoke calls; `--no-smoke` turns it off. */
  readonly smoke: boolean
  /** Use cached inputs only and fail an entry whose input is not cached. */
  readonly offline: boolean
  /** Output folder as typed, absolute or relative to the repository root. */
  readonly out: string
  /** Time limit of one CLI step, in seconds. */
  readonly timeoutSeconds: number
  /** Print the machine-readable report on stdout instead of the summary. */
  readonly json: boolean
  /** Print the usage text and run nothing. */
  readonly help: boolean
}

/**
 * A flag without a value.
 * @param flags - The flags decoded so far.
 * @returns The flags with this switch applied.
 */
export type SwitchFlag = (flags: RunFlags) => RunFlags

/**
 * A flag that takes the next argument as its value.
 * @param flags - The flags decoded so far.
 * @param value - The argument after the flag.
 * @returns The updated flags; fails with `FlagsInvalid` when the value is not acceptable.
 */
export type ValueFlag = (
  flags: RunFlags,
  value: string,
) => Effect.Effect<RunFlags, FlagsInvalid>
