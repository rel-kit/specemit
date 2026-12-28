/**
 * Types of `verification-limit.ts`: the limits one type-check runs under and
 * the size of the project they were derived from.
 */
import type * as Duration from 'effect/Duration'

/** Where a time limit came from. */
export type VerificationLimitSource = 'scaled' | 'configured'

/** Limits of one type-check. */
export type VerificationLimit = {
  /** Longest the compiler may run before it is stopped. */
  readonly duration: Duration.Duration
  /** `configured` when `SPECEMIT_VERIFY_TIMEOUT` set it, `scaled` when it was derived from the output size. */
  readonly source: VerificationLimitSource
  /** Number of generated files. */
  readonly files: number
  /** Total size of the generated files in UTF-8 bytes. */
  readonly bytes: number
}

/** Settings read once when the verifier Layer is built. */
export type VerificationSettings = {
  /** Time limit from `SPECEMIT_VERIFY_TIMEOUT`, when set. */
  readonly timeout: Duration.Duration | undefined
  /** Compiler heap in megabytes from `SPECEMIT_VERIFY_MEMORY`, when set. */
  readonly memoryMegabytes: number | undefined
}
