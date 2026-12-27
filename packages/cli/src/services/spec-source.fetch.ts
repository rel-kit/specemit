/**
 * Reading strategies behind `SpecSource.load`: choose the reader for a file,
 * URL or stdin origin, retry a URL once with a masked header when it answers
 * 401/403 in an interactive run. No failure message is built from a header
 * value; `$ref` locations are read by `spec-source.refs.ts`. All platform services arrive in a
 * `SpecSourceDeps` captured by the service Layer.
 */
import * as Effect from 'effect/Effect'
import { SpecUnreachable } from '../errors'
import type { SourceLabel } from '../errors.types'
import { promptedHeader, sourceLabel, withHeader } from './spec-source.origin'
import { fetchBytes, readFileBytes, readStdinBytes } from './spec-source.read'
import type {
  LoadOptions,
  RawSpec,
  SpecOrigin,
  SpecSourceDeps,
  SpecSourceError,
} from './spec-source.types'

/**
 * The failure for a URL that still refuses access.
 * @param source - Redacted label.
 * @param status - 401 or 403.
 * @returns `SpecUnreachable` telling the user to pass `--header`, without any value.
 */
const accessDenied = (source: SourceLabel, status: number) =>
  new SpecUnreachable({
    source,
    status,
    reason: `the server answered HTTP ${status}; pass --header "Authorization: <value>"`,
  })

/**
 * Ask for a header and fetch again once.
 * @param deps - Platform services and the run's prompter.
 * @param origin - URL origin.
 * @param options - Headers and timeout.
 * @param maxBytes - Size limit.
 * @param status - Status of the refused attempt.
 * @returns The bytes and the merged headers; a second refusal is `SpecUnreachable`.
 */
const retryWithPromptedHeader = (
  deps: SpecSourceDeps,
  origin: Extract<SpecOrigin, { kind: 'url' }>,
  options: LoadOptions,
  maxBytes: number,
  status: number,
) =>
  Effect.gen(function* () {
    const source = sourceLabel(origin)
    const answer = yield* deps.prompter.password({
      id: 'header',
      label: 'header for the protected specification URL',
      flag: '--header',
      message: `${origin.display} answered ${status}. Enter a header ("Name: value", or a value sent as Authorization)`,
    })
    const headers = withHeader(options.headers, promptedHeader(answer))
    const bytes = yield* fetchBytes(
      deps.client,
      origin.url,
      source,
      headers,
      options.timeout,
      maxBytes,
    ).pipe(
      Effect.catchTag('Cli.SpecAuthRequired', (e) =>
        Effect.fail(accessDenied(source, e.status)),
      ),
    )
    return { bytes, headers }
  })

/**
 * Fetch a URL, asking once for a header when it answers 401/403 interactively.
 * @param deps - Platform services and the run's prompter.
 * @param origin - URL origin.
 * @param options - Headers and timeout.
 * @param maxBytes - Size limit.
 * @returns The bytes and the headers that worked.
 */
const fetchWithAuth = (
  deps: SpecSourceDeps,
  origin: Extract<SpecOrigin, { kind: 'url' }>,
  options: LoadOptions,
  maxBytes: number,
): Effect.Effect<RawSpec, SpecSourceError> => {
  const source = sourceLabel(origin)
  return fetchBytes(
    deps.client,
    origin.url,
    source,
    options.headers,
    options.timeout,
    maxBytes,
  ).pipe(
    Effect.map((bytes) => ({ bytes, headers: options.headers })),
    Effect.catchTag('Cli.SpecAuthRequired', (denied) =>
      deps.prompter.interactive
        ? retryWithPromptedHeader(
            deps,
            origin,
            options,
            maxBytes,
            denied.status,
          )
        : Effect.fail(accessDenied(source, denied.status)),
    ),
  )
}

/**
 * Read the bytes for an origin.
 * @param deps - Platform services and the run's prompter.
 * @param origin - Classified reference.
 * @param options - Load options.
 * @param maxBytes - Size limit.
 * @returns The bytes and effective headers.
 */
export const readRaw = (
  deps: SpecSourceDeps,
  origin: SpecOrigin,
  options: LoadOptions,
  maxBytes: number,
): Effect.Effect<RawSpec, SpecSourceError> => {
  switch (origin.kind) {
    case 'file':
      return readFileBytes(
        deps.fs,
        origin.absolutePath,
        sourceLabel(origin),
        maxBytes,
      ).pipe(Effect.map((bytes): RawSpec => ({ bytes, headers: [] })))
    case 'stdin':
      return readStdinBytes(deps.stdio, maxBytes).pipe(
        Effect.map((bytes): RawSpec => ({ bytes, headers: [] })),
      )
    case 'url':
      return fetchWithAuth(deps, origin, options, maxBytes)
  }
}
