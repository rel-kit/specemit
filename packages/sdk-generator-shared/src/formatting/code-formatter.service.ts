/**
 * `CodeFormatter`: the one formatting step for generated output. Every
 * target and generator hands it the files it planned (SDK, docs, Postman and
 * OpenAPI targets in the CLI; the Scalar and MCP generators before they
 * verify and hash their projects) and gets them back formatted with
 * `specemitPrettierOptions`, never the user's Prettier configuration.
 *
 * The default formats file by file, at most `formatConcurrency` at once (on
 * worker threads for large batches, one batch at a time in the whole
 * process), until each file is a fixed point, so
 * the whole output is never one string and formatting the result again
 * changes nothing. `formatFiles` cannot fail: a file Prettier rejects keeps
 * its generated contents and is listed in the report (the typed
 * `FormatFailed` is recovered per file and logged as a warning), and a file
 * over `maxFormatCharacters` is left as generated.
 *
 * It is a `Context.Reference`, like `AssetLocator` and `ArchivePolicy`:
 * formatting needs no credentials or resources and is on by default, so
 * generators read it from the calling fiber without a new requirement, and a
 * caller turns it off for one run by providing `CodeFormatter.disabled`
 * around the call (`--no-format`). An interrupted run does not wait for the
 * files in flight: its worker threads are terminated at once. Prettier has
 * no cancellation, so a file being formatted on the calling thread runs to
 * the end of its current pass and its result is dropped.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { formatFiles } from './code-formatter.files'
import { formatSource } from './code-formatter.source'
import type { CodeFormatterShape } from './code-formatter.types'
export type * from './code-formatter.types'

/** Prettier with specemit's fixed options; the default. */
const prettierFormatter: CodeFormatterShape = { formatSource, formatFiles }

/** The formatter that changes nothing, for `--no-format`. */
const disabledFormatter: CodeFormatterShape = {
  formatSource: (_path, source) => Effect.succeed(source),
  formatFiles: (files) =>
    Effect.succeed({
      files,
      report: {
        formatted: 0,
        untouched: files.length,
        skippedBySize: [],
        failures: [],
        maxCharacters: 0,
        workers: 0,
      },
    }),
}

/**
 * Formats generated files; see `CodeFormatterShape`.
 * @remarks A `Context.Reference` whose default is the Prettier formatter. Provide `CodeFormatter.disabled` (or a test double) with `Effect.provideService` around a generator or target call to replace it for that call only.
 */
export class CodeFormatter extends Context.Reference<CodeFormatterShape>(
  '@specemit/CodeFormatter',
  { defaultValue: () => prettierFormatter },
) {
  /** The Prettier formatter; what a run that formats provides, and the default. */
  static readonly prettier: CodeFormatterShape = prettierFormatter

  /** The formatter that returns every file unchanged; what a run that does not format provides. */
  static readonly disabled: CodeFormatterShape = disabledFormatter

  /** Explicitly provide the Prettier formatter; equivalent to providing nothing. */
  static readonly layer: Layer.Layer<never> = Layer.succeed(
    this,
    prettierFormatter,
  )

  /** Layer form of `disabled`, for compositions built from Layers. */
  static readonly passthrough: Layer.Layer<never> = Layer.succeed(
    this,
    disabledFormatter,
  )
}
