/**
 * How CLI targets use the shared `CodeFormatter`. The `sdk`, `docs`,
 * `postman` and `openapi` targets pass their planned files through
 * `formatPlannedFiles` before they verify or return them; the `scalar` and
 * `mcp` generators format inside their own workflow (before they hash and
 * type-check their project) and the targets only translate the report with
 * `formattingDiagnostics`. Commands choose the formatter once per run with
 * `withFormatting` (`--no-format`, `format: false`); callers that discard the
 * files, such as `mcp serve`, use `withoutFormatting`, and the SDK target
 * uses `withPrettierFormatting` when its own `format` option says `prettier`.
 * Nothing here can fail.
 */
import * as Effect from 'effect/Effect'
import { formatDiagnostics } from '@specemit/sdk-generator-shared/formatting/code-formatter.report'
import { CodeFormatter } from '@specemit/sdk-generator-shared/formatting/code-formatter.service'
import type { FormatReport } from '@specemit/sdk-generator-shared/formatting/code-formatter.types'
import type { SpecDiagnostic } from '../errors.types'
import type { TargetNameValue } from '../services/config-file.types'
import type { TargetFile } from './target.types'

/**
 * The diagnostics of a formatting pass, with paths below the output folder.
 * @param target - Target whose folder the files are written to.
 * @param report - Report from `CodeFormatter.formatFiles`.
 * @returns One `info` entry counting files skipped for their size and one `warning` per file that could not be parsed; empty when every file was formatted.
 */
export const formattingDiagnostics = (
  target: TargetNameValue,
  report: FormatReport,
): ReadonlyArray<SpecDiagnostic> => formatDiagnostics(report, target)

/**
 * Format a target's planned files with the run's formatter.
 * @param target - Target the files belong to.
 * @param files - Planned files in output order.
 * @param keep - Paths to return byte for byte, for a file whose bytes carry an identity (the normalized OpenAPI document); none by default.
 * @returns The files in the same order, formatted where possible, and the diagnostics of the pass. Never fails: an unparsable or oversized file keeps its generated contents.
 */
export const formatPlannedFiles = Effect.fn('Target.formatFiles')(function* (
  target: TargetNameValue,
  files: ReadonlyArray<TargetFile>,
  keep?: ReadonlySet<string>,
) {
  const formatter = yield* CodeFormatter
  const formatted = yield* formatter.formatFiles(
    files,
    keep === undefined ? {} : { keep },
  )
  return {
    files: formatted.files,
    diagnostics: formattingDiagnostics(target, formatted.report),
  }
})

/**
 * Run an effect with Prettier formatting, whatever the caller provided.
 * @typeParam A - Result of the effect.
 * @typeParam E - Its failures, unchanged.
 * @typeParam R - Its requirements, unchanged.
 * @param effect - A planning or writing step.
 * @returns The same effect with the Prettier formatter.
 */
export const withPrettierFormatting = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> =>
  Effect.provideService(effect, CodeFormatter, CodeFormatter.prettier)

/**
 * Run an effect without formatting what it generates.
 * @typeParam A - Result of the effect.
 * @typeParam E - Its failures, unchanged.
 * @typeParam R - Its requirements, unchanged.
 * @param effect - A run with formatting turned off, or a generator call whose files are discarded.
 * @returns The same effect with the pass-through formatter.
 */
export const withoutFormatting = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> =>
  Effect.provideService(effect, CodeFormatter, CodeFormatter.disabled)

/**
 * Choose the formatter for everything a run plans.
 * @typeParam A - Result of the planning effect.
 * @typeParam E - Its failures, unchanged.
 * @typeParam R - Its requirements, unchanged.
 * @param enabled - `CommandContext.format`: off with `--no-format` or `format: false`.
 * @returns `withPrettierFormatting` when enabled, otherwise `withoutFormatting`.
 */
export const withFormatting = (
  enabled: boolean,
): (<A, E, R>(effect: Effect.Effect<A, E, R>) => Effect.Effect<A, E, R>) =>
  enabled ? withPrettierFormatting : withoutFormatting
