/**
 * Contract types of the generated-output formatter. `CodeFormatter`
 * (`code-formatter.service.ts`) takes the files a target or generator planned
 * and returns them with formatted contents plus a `FormatReport` that says how
 * many were formatted, which were left alone because of their size, and which
 * could not be parsed. `code-formatter.report.ts` turns that report into
 * diagnostics. Nothing here executes.
 */
import type * as Effect from 'effect/Effect'
import type { FormatFailed } from './code-formatter.errors'

/** A planned output file; only string contents with a known extension are formatted. */
export type FormattableFile = {
  /** Path relative to the output folder, with `/` separators. */
  readonly path: string
  /** File contents; binary contents are passed through untouched. */
  readonly content: string | Uint8Array
}

/** One file the formatter could not parse; its generated contents were kept. */
export type FormatFailure = {
  /** Path of the file as it was planned. */
  readonly path: string
  /** First line of the parser's message, with the position when it gives one. */
  readonly message: string
}

/** What one `formatFiles` call did, in counts and paths; safe to print. */
export type FormatReport = {
  /** Files whose contents went through the formatter successfully. */
  readonly formatted: number
  /** Files passed through because their type is not formatted (binary, text without a parser). */
  readonly untouched: number
  /** Paths left as generated because their contents exceed `maxCharacters`. */
  readonly skippedBySize: ReadonlyArray<string>
  /** Files kept as generated because the formatter failed on them. */
  readonly failures: ReadonlyArray<FormatFailure>
  /** The size limit that was applied, in characters; `0` when formatting was off. */
  readonly maxCharacters: number
  /** Worker threads the files were formatted on; `0` when the calling thread did all of it. Merged reports give the largest of their passes. */
  readonly workers: number
}

/**
 * The files of one call with their report.
 * @typeParam F - The caller's file type; every other field of a file is kept.
 */
export type FormatOutcome<F extends FormattableFile> = {
  /** The input files in the input order, formatted where possible. */
  readonly files: ReadonlyArray<F>
  /** What happened to them. */
  readonly report: FormatReport
}

/**
 * Formats one source text of a formatted type; the calling thread or a worker pool.
 * @param path - Path that selects the parser.
 * @param source - Full contents of the file.
 * @returns A lazy Effect yielding the formatted text, or `FormatFailed`.
 */
export type FormatRunner = (
  path: string,
  source: string,
) => Effect.Effect<string, FormatFailed>

/** Per-call exceptions to formatting. */
export type FormatFilesOptions = {
  /** Paths emitted exactly as given, such as a vendored, already minified bundle. */
  readonly keep?: ReadonlySet<string>
}

/** The formatter every target and generator sends its planned files through. */
export interface CodeFormatterShape {
  /**
   * Format one source text by the type its path implies.
   * @param path - Path that selects the parser; a path with no known type returns the source unchanged.
   * @param source - Full contents of the file.
   * @returns A lazy Effect yielding the formatted text, or `FormatFailed` when the parser rejects the source. No size limit applies here.
   */
  readonly formatSource: (
    path: string,
    source: string,
  ) => Effect.Effect<string, FormatFailed>

  /**
   * Format planned files one by one, at most four at a time.
   * @typeParam F - The caller's file type.
   * @param files - Planned files; order and paths are kept.
   * @param options - Paths to pass through untouched; none by default.
   * @returns A lazy Effect that never fails: a file that cannot be parsed or is over the size limit keeps its generated contents and is named in the report.
   */
  readonly formatFiles: <F extends FormattableFile>(
    files: ReadonlyArray<F>,
    options?: FormatFilesOptions,
  ) => Effect.Effect<FormatOutcome<F>>
}

/**
 * What happened to one file inside `formatFiles`, before the report is built.
 * @typeParam F - The caller's file type.
 */
export type FileOutcome<F extends FormattableFile> =
  | {
      /** `Formatted`: contents replaced; `Untouched`: not a formatted type; `TooLarge`: over the size limit. */
      readonly _tag: 'Formatted' | 'Untouched' | 'TooLarge'
      /** The file to emit. */
      readonly file: F
    }
  | {
      /** The formatter failed; the generated contents are emitted. */
      readonly _tag: 'Failed'
      /** The file as it was planned. */
      readonly file: F
      /** Why it was kept. */
      readonly failure: FormatFailure
    }

/** The runner chosen for one batch. */
export type BatchRunner = {
  /** Formats one source text. */
  readonly run: FormatRunner
  /** Worker threads behind `run`; `0` for the calling thread. */
  readonly workers: number
}
