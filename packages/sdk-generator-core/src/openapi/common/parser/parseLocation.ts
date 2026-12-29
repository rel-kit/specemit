/**
 * Attaches a document location to failures of the synchronous OpenAPI parser.
 * The parser reads operations and component schemas with plain functions that
 * throw on input they cannot read, and the thrown `TypeError` says nothing
 * about which part of the contract caused it. `getServices` and `getModels`
 * run each operation and schema through `locateParseFailure`, which rethrows
 * the failure as a `ParseLocationError` carrying the JSON Pointer of that
 * node. `ClientParserService` reads it with `describeParseFailure` and puts
 * the reason and pointer on the `ParseError` it reports.
 */
import * as Data from 'effect/Data'

/** A parser failure together with the contract node being read when it happened. */
export class ParseLocationError extends Data.TaggedError('ParseLocationError')<{
  /** The parser's original failure; its message names what could not be read. */
  readonly cause: Error

  /** JSON Pointer of the operation, parameter list or schema being parsed. */
  readonly pointer: string
}> {
  /**
   * Sentence combining the location and the original reason.
   * @returns Text safe to show to the person who supplied the contract.
   */
  override get message(): string {
    return `${this.cause.message} (${this.pointer})`
  }
}

/**
 * Escape one path segment for use in a JSON Pointer.
 * @param segment - Member name such as a path template or schema name.
 * @returns The segment with `~` and `/` escaped per RFC 6901.
 */
export const pointerSegment = (segment: string): string =>
  segment.replace(/~/g, '~0').replace(/\//g, '~1')

/**
 * Build the JSON Pointer of an operation.
 * @param path - Path template, such as `/pets/{id}`.
 * @param method - HTTP method in any case.
 * @returns `/paths/<escaped path>/<method in lower case>`, such as `/paths/~1pets~1{id}/get`.
 */
export const operationPointer = (path: string, method: string): string =>
  `/paths/${pointerSegment(path)}/${method.toLowerCase()}`

/**
 * Run one parser step and locate its failure.
 * @param pointer - JSON Pointer of the node the step reads.
 * @param step - Synchronous parser step.
 * @returns The step's result.
 * @throws ParseLocationError when the step throws; a failure that already
 * carries a location is rethrown unchanged so the innermost pointer wins.
 * @typeParam A - Result of the parser step.
 */
export const locateParseFailure = <A>(pointer: string, step: () => A): A => {
  try {
    return step()
  } catch (cause) {
    if (cause instanceof ParseLocationError) throw cause
    throw new ParseLocationError({
      cause: cause instanceof Error ? cause : new Error(String(cause)),
      pointer,
    })
  }
}

/**
 * Describe a parser failure for the `sdk-parse-failed` diagnostic.
 * @param cause - Failure caught around the whole parse.
 * @returns The reason as a sentence, and the pointer when the failure was located.
 */
export const describeParseFailure = (
  cause: Error,
): { readonly message: string; readonly pointer: string | undefined } => {
  if (cause instanceof ParseLocationError)
    return {
      message: `Unable to parse OpenAPI input at ${cause.pointer}: ${cause.cause.message}`,
      pointer: cause.pointer,
    }
  return {
    message: `Unable to parse OpenAPI input: ${cause.message}`,
    pointer: undefined,
  }
}
