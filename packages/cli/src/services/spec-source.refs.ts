/**
 * Reads the locations named by external `$ref`s for `SpecSource` bundling.
 * Remote references are fetched with the same timeout and size cap as the
 * specification, and the headers that worked for the specification are sent
 * only when the reference has the same origin, so a credential never leaves
 * the host the user gave it to. Local references are read through the
 * platform file system. Every failure becomes `SpecInvalid` naming the
 * redacted location.
 */
import * as Effect from 'effect/Effect'
import { SpecInvalid } from '../errors'
import type { SourceLabel } from '../errors.types'
import { redactUrl, sourceLabel } from './spec-source.origin'
import { fetchBytes, readFileBytes } from './spec-source.read'
import type {
  LoadOptions,
  RequestHeader,
  SpecOrigin,
  SpecSourceDeps,
} from './spec-source.types'

/**
 * Turn a `file:` URL or path from `$RefParser` into a file system path.
 * @param location - Location as resolved by the parser.
 * @returns An absolute path.
 */
const filePath = (location: string): string =>
  location.startsWith('file:')
    ? decodeURIComponent(new URL(location).pathname)
    : location

/**
 * Build the reader for locations named by external `$ref`s.
 * @param deps - Platform services.
 * @param origin - Specification origin; headers go only to its own origin.
 * @param headers - Headers that worked for the specification.
 * @param options - Timeout.
 * @param maxBytes - Size limit per referenced file.
 * @returns A reader whose failures are `SpecInvalid` naming the location.
 */
export const refReader =
  (
    deps: SpecSourceDeps,
    origin: SpecOrigin,
    headers: ReadonlyArray<RequestHeader>,
    options: LoadOptions,
    maxBytes: number,
  ) =>
  (location: string): Effect.Effect<string, SpecInvalid> => {
    const remote = /^https?:\/\//i.test(location) && URL.canParse(location)
    const display = remote ? redactUrl(new URL(location)) : location
    const label: SourceLabel = { kind: remote ? 'url' : 'file', display }
    const sameOrigin =
      remote &&
      origin.kind === 'url' &&
      new URL(location).origin === origin.url.origin
    const bytes = remote
      ? fetchBytes(
          deps.client,
          new URL(location),
          label,
          sameOrigin ? headers : [],
          options.timeout,
          maxBytes,
        )
      : readFileBytes(deps.fs, filePath(location), label, maxBytes)
    return bytes.pipe(
      Effect.map((data) => new TextDecoder().decode(data)),
      Effect.mapError(
        (error) =>
          new SpecInvalid({
            source: sourceLabel(origin),
            code: 'OPENAPI_EXTERNAL_REF_UNRESOLVED',
            detail:
              error._tag === 'Cli.SpecAuthRequired'
                ? `${display} answered ${error.status}`
                : error.message,
            diagnostics: [],
          }),
      ),
    )
  }
