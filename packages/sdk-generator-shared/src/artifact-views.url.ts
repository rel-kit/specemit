/**
 * Rebuilds a Postman request URL for display: the raw string when the
 * collection has one, otherwise protocol, host, port, path, enabled query
 * parameters and hash joined the way Postman shows them. Used by
 * `postmanRequestViews`; pure and total over untrusted JSON.
 */
import * as Predicate from 'effect/Predicate'
import type { JsonObject } from './generator/artifact-workflows/types'

/**
 * Narrow a JSON value to an object.
 * @param value - Any JSON value.
 * @returns The object, or an empty object for anything else.
 */
export const objectValue = (value: JsonObject[string]): JsonObject =>
  // A non-array object parsed from JSON has string keys only, which is all `JsonObject` promises.
  Predicate.isObject(value) && !Array.isArray(value)
    ? (value as JsonObject)
    : {}

/**
 * Join a URL part that may be a string or a list of segments.
 * @param part - `host` or `path` value.
 * @param separator - `.` for hosts, `/` for paths.
 * @returns The joined text, or an empty string.
 */
const joined = (part: JsonObject[string], separator: string): string =>
  Array.isArray(part)
    ? part.join(separator)
    : Predicate.isString(part)
      ? part
      : ''

/**
 * The enabled query parameters as `?key=value&…`.
 * @param query - `query` value of a URL object.
 * @returns The query string, or an empty string.
 */
const queryString = (query: JsonObject[string]): string => {
  if (!Array.isArray(query) || query.length === 0) return ''
  const pairs = query
    .map(objectValue)
    .filter((item) => item.disabled !== true)
    .map((item) => `${String(item.key)}=${String(item.value ?? '')}`)
  return `?${pairs.join('&')}`
}

/**
 * Display URL of a Postman request.
 * @param url - The request's `url` value: a string or a URL object.
 * @returns The URL text.
 */
export const postmanRequestUrl = (url: JsonObject[string]): string => {
  if (Predicate.isString(url)) return url
  const parts = objectValue(url)
  if (Predicate.isString(parts.raw)) return parts.raw
  const protocol = Predicate.isString(parts.protocol)
    ? `${parts.protocol}://`
    : ''
  const port = parts.port ? `:${String(parts.port)}` : ''
  const hash = parts.hash ? `#${String(parts.hash)}` : ''
  return `${protocol}${joined(parts.host, '.')}${port}/${joined(parts.path, '/')}${queryString(parts.query)}${hash}`
}
