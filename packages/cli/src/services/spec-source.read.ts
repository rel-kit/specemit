/**
 * Byte readers behind `SpecSource`: a file through `FileSystem`, a URL through
 * `HttpClient` with headers, a timeout and a size cap, and stdin through
 * `Stdio`. Each enforces the same byte limit while reading, so an oversized
 * input stops early. A 401/403 response becomes `SpecAuthRequired` for the
 * service to handle; every other failure is `SpecUnreachable` or `SpecInvalid`
 * with a message built from the redacted source label, never from headers.
 */
import * as Data from 'effect/Data'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type * as HttpClient from 'effect/http/HttpClient'
import type * as Stdio from 'effect/Stdio'
import * as Stream from 'effect/Stream'
import { SpecInvalid, SpecUnreachable } from '../errors'
import type { SourceLabel } from '../errors.types'
import { headerRecord } from './spec-source.origin'
import type { RequestHeader } from './spec-source.types'

/** The URL answered 401 or 403; handled inside `SpecSource`, never surfaced. */
class SpecAuthRequired extends Data.TaggedError('Cli.SpecAuthRequired')<{
  /** HTTP status, 401 or 403. */
  readonly status: number
}> {}

/**
 * The failure for input over the size limit.
 * @param source - Redacted label.
 * @param maxBytes - Limit in bytes.
 * @returns `SpecInvalid` with code `SPEC_TOO_LARGE` (exit 3).
 */
const tooLarge = (source: SourceLabel, maxBytes: number) =>
  new SpecInvalid({
    source,
    code: 'SPEC_TOO_LARGE',
    detail: `Specifications must be ${Math.floor(maxBytes / 1024 / 1024)} MiB or smaller.`,
    diagnostics: [],
  })

/**
 * Join chunks into one array.
 * @param chunks - Chunks in order.
 * @param size - Total length in bytes.
 * @returns The joined bytes.
 */
const concatBytes = (
  chunks: ReadonlyArray<Uint8Array>,
  size: number,
): Uint8Array => {
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return bytes
}

/**
 * Collect a byte stream, failing as soon as it exceeds the limit.
 * @typeParam E - Stream failure.
 * @param stream - Bytes to collect.
 * @param maxBytes - Limit in bytes.
 * @param onTooLarge - Failure used when the limit is passed.
 * @returns The concatenated bytes.
 */
const collectBounded = <E>(
  stream: Stream.Stream<Uint8Array, E>,
  maxBytes: number,
  onTooLarge: SpecInvalid,
): Effect.Effect<Uint8Array, E | SpecInvalid> =>
  Stream.runFoldEffect(
    stream,
    () => ({ chunks: [] as Array<Uint8Array>, size: 0 }),
    (acc, chunk) => {
      const size = acc.size + chunk.byteLength
      if (size > maxBytes) return Effect.fail(onTooLarge)
      acc.chunks.push(chunk)
      return Effect.succeed({ chunks: acc.chunks, size })
    },
  ).pipe(Effect.map(({ chunks, size }) => concatBytes(chunks, size)))

/**
 * Read a file, checking its size before reading it.
 * @param fs - Platform file system.
 * @param absolutePath - File to read.
 * @param source - Redacted label.
 * @param maxBytes - Limit in bytes.
 * @returns The bytes; `SpecUnreachable` when the file cannot be read.
 */
export const readFileBytes = Effect.fn('SpecSource.readFile')(function* (
  fs: FileSystem.FileSystem,
  absolutePath: string,
  source: SourceLabel,
  maxBytes: number,
) {
  const unreachable = (reason: string) =>
    new SpecUnreachable({ source, reason })
  const info = yield* fs
    .stat(absolutePath)
    .pipe(
      Effect.mapError((error) =>
        unreachable(
          error.reason._tag === 'NotFound' ? 'file not found' : error.message,
        ),
      ),
    )
  if (info.type !== 'File') return yield* unreachable('not a file')
  if (Number(info.size) > maxBytes) return yield* tooLarge(source, maxBytes)
  return yield* fs
    .readFile(absolutePath)
    .pipe(Effect.mapError((error) => unreachable(error.message)))
})

/**
 * Read standard input.
 * @param stdio - Platform stdio.
 * @param maxBytes - Limit in bytes.
 * @returns The piped bytes.
 */
export const readStdinBytes = (stdio: Stdio.Stdio, maxBytes: number) => {
  const source: SourceLabel = { kind: 'stdin', display: 'stdin' }
  return collectBounded(stdio.stdin, maxBytes, tooLarge(source, maxBytes)).pipe(
    Effect.mapError((error) =>
      error instanceof SpecInvalid
        ? error
        : new SpecUnreachable({ source, reason: error.message }),
    ),
  )
}

/**
 * Fetch a URL with headers, a timeout covering the whole body, and a size cap.
 * @param client - Platform HTTP client.
 * @param url - URL to fetch, with its query string.
 * @param source - Redacted label used in every failure.
 * @param headers - Headers to send.
 * @param timeout - Limit for the request and body.
 * @param maxBytes - Limit in bytes.
 * @returns The body; `SpecAuthRequired` on 401/403, `SpecUnreachable` on other failures.
 */
export const fetchBytes = (
  client: HttpClient.HttpClient,
  url: URL,
  source: SourceLabel,
  headers: ReadonlyArray<RequestHeader>,
  timeout: Duration.Duration,
  maxBytes: number,
) =>
  Effect.gen(function* () {
    const response = yield* client
      .get(url, { headers: headerRecord(headers) })
      .pipe(
        Effect.mapError(
          (error) =>
            new SpecUnreachable({
              source,
              reason: `request failed (${error.reason._tag})`,
            }),
        ),
      )
    if (response.status === 401 || response.status === 403)
      return yield* new SpecAuthRequired({ status: response.status })
    if (response.status < 200 || response.status >= 300)
      return yield* new SpecUnreachable({
        source,
        reason: `the server answered HTTP ${response.status}`,
        status: response.status,
      })
    const declared = Number(response.headers['content-length'] ?? '0')
    if (declared > maxBytes) return yield* tooLarge(source, maxBytes)
    return yield* collectBounded(
      response.stream,
      maxBytes,
      tooLarge(source, maxBytes),
    ).pipe(
      Effect.mapError((error) =>
        error instanceof SpecInvalid
          ? error
          : new SpecUnreachable({
              source,
              reason: 'the response body could not be read',
            }),
      ),
    )
  }).pipe(
    Effect.timeoutOrElse({
      duration: timeout,
      orElse: () =>
        Effect.fail(
          new SpecUnreachable({
            source,
            reason: `no response within ${Duration.toSeconds(timeout)} seconds`,
          }),
        ),
    }),
    Effect.withSpan('SpecSource.fetch'),
  )
