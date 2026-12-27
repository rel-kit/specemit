/**
 * Pure helpers at the edge of `SpecSource`: classifying a specification
 * reference as a file, URL or stdin, producing the redacted display form of a
 * URL (no credentials, query string or fragment), and parsing `--header`
 * values. Header parsing errors name the header but never echo its value.
 */
import * as Effect from 'effect/Effect'
import * as Redacted from 'effect/Redacted'
import { UsageError } from '../errors'
import type { SourceLabel } from '../errors.types'
import type { RequestHeader, SpecOrigin } from './spec-source.types'

/** An HTTP header name (RFC 9110 token). */
const headerName = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/

/**
 * Remove credentials, query string and fragment from a URL.
 * @param url - Parsed URL.
 * @returns `origin + pathname`, safe to print and to store in the manifest.
 */
export const redactUrl = (url: URL): string => `${url.origin}${url.pathname}`

/**
 * Classify a specification reference.
 * @param reference - `-`, an `http(s)` URL, or a file path.
 * @param resolvePath - Resolves a file path against the working directory.
 * @returns The origin; anything that is not `-` or an `http(s)` URL is a file path.
 */
export const classifyReference = (
  reference: string,
  resolvePath: (path: string) => string,
): SpecOrigin => {
  if (reference === '-') return { kind: 'stdin', display: 'stdin' }
  if (/^https?:\/\//i.test(reference) && URL.canParse(reference)) {
    const url = new URL(reference)
    return { kind: 'url', url, display: redactUrl(url) }
  }
  return {
    kind: 'file',
    absolutePath: resolvePath(reference),
    display: reference,
  }
}

/**
 * The printable label of an origin.
 * @param origin - Classified reference.
 * @returns Kind and display text without secrets.
 */
export const sourceLabel = (origin: SpecOrigin): SourceLabel => ({
  kind: origin.kind,
  display: origin.display,
})

/**
 * Parse one `Name: value` header.
 * @param raw - Value given to `--header`.
 * @returns The header with a redacted value; `UsageError` naming only the header name when malformed.
 */
export const parseHeader = (
  raw: string,
): Effect.Effect<RequestHeader, UsageError> => {
  const separator = raw.indexOf(':')
  const name = separator === -1 ? '' : raw.slice(0, separator).trim()
  const value = separator === -1 ? '' : raw.slice(separator + 1).trim()
  if (!headerName.test(name) || value === '')
    return Effect.fail(
      new UsageError({
        detail: `--header must look like "Name: value"${name ? ` (got a malformed "${name}" header)` : ''}.`,
      }),
    )
  return Effect.succeed({ name, value: Redacted.make(value) })
}

/**
 * Turn the answer to the 401/403 prompt into a header. A bare value is sent
 * as `Authorization`; `Name: value` names the header.
 * @param answer - Masked prompt answer.
 * @returns The header to retry with.
 */
export const promptedHeader = (answer: string): RequestHeader => {
  const separator = answer.indexOf(':')
  const name = separator === -1 ? '' : answer.slice(0, separator).trim()
  if (separator !== -1 && headerName.test(name))
    return { name, value: Redacted.make(answer.slice(separator + 1).trim()) }
  return { name: 'Authorization', value: Redacted.make(answer.trim()) }
}

/**
 * Replace headers of the same name (case-insensitive) with a new one.
 * @param headers - Current headers.
 * @param header - Header to add.
 * @returns The merged list.
 */
export const withHeader = (
  headers: ReadonlyArray<RequestHeader>,
  header: RequestHeader,
): ReadonlyArray<RequestHeader> => [
  ...headers.filter((h) => h.name.toLowerCase() !== header.name.toLowerCase()),
  header,
]

/**
 * Plain header record for one request; the only place values are unwrapped.
 * @param headers - Headers to send.
 * @returns Name-to-value record passed directly to the HTTP client.
 */
export const headerRecord = (
  headers: ReadonlyArray<RequestHeader>,
): Record<string, string> =>
  Object.fromEntries(headers.map((h) => [h.name, Redacted.value(h.value)]))
