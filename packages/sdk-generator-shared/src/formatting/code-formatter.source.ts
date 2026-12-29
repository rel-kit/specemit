/**
 * Formats one source text with Prettier on the calling thread, and holds the
 * two conversions every formatting path shares: a thrown Prettier error to
 * the typed `FormatFailed`, and a `StableResult` to either its text or a
 * `FormatFailed` when the text never settled. This module and the worker
 * program are the only callers of Prettier.
 */
import * as Effect from 'effect/Effect'
import { format } from 'prettier'
import {
  isFormattedPath,
  maxFormatPasses,
  prettierOptionsFor,
} from './code-formatter.config'
import { FormatFailed } from './code-formatter.errors'
import { formatUntilStable } from './code-formatter.stabilize'
import type {
  PrettierFormat,
  StableResult,
} from './code-formatter.worker.types'

/**
 * Describe a formatter error for one file.
 * @param path - Path of the file.
 * @param cause - The error Prettier raised.
 * @returns `FormatFailed` carrying the first line of the message, which holds the syntax error and its position without the code frame.
 */
export const formatFailure = (path: string, cause: Error): FormatFailed =>
  new FormatFailed({
    path,
    detail: cause.message.split('\n', 1)[0] ?? cause.message,
    cause,
  })

/**
 * Accept a formatting result only when it is a fixed point.
 * @param path - Path of the file.
 * @param result - Outcome of `formatUntilStable`.
 * @returns A lazy Effect yielding the text, or `FormatFailed` when it was still changing after `maxFormatPasses` passes; writing such text would make the next formatting run change the file.
 */
export const settledText = (
  path: string,
  result: StableResult,
): Effect.Effect<string, FormatFailed> =>
  result.settled
    ? Effect.succeed(result.text)
    : Effect.fail(
        formatFailure(
          path,
          new Error(
            `the output still changed after ${maxFormatPasses} formatting passes`,
          ),
        ),
      )

/**
 * Build the calling-thread formatter around a `format` function.
 * @param format - Prettier's `format`, or a stand-in with the same contract.
 * @returns A function from path and source to a lazy Effect yielding the formatted text; the source unchanged when the path is not a formatted type; `FormatFailed` when `format` throws or the text does not settle within `maxFormatPasses` passes.
 */
export const formatSourceWith = (format: PrettierFormat) =>
  Effect.fn('CodeFormatter.formatSource')(function* (
    path: string,
    source: string,
  ) {
    if (!isFormattedPath(path)) return source
    const result = yield* Effect.tryPromise({
      try: () =>
        formatUntilStable(
          format,
          source,
          prettierOptionsFor(path),
          maxFormatPasses,
        ),
      catch: (thrown) =>
        formatFailure(
          path,
          thrown instanceof Error ? thrown : new Error(String(thrown)),
        ),
    })
    return yield* settledText(path, result)
  })

/**
 * Run Prettier over one source text until it settles.
 * @param path - Path that selects the parser.
 * @param source - Full contents of the file.
 * @returns A lazy Effect yielding the formatted text; the source unchanged when the path is not a formatted type; `FormatFailed` when Prettier throws or the text does not settle.
 */
export const formatSource = formatSourceWith(format)
