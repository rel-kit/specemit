/**
 * Types for `postman-merged-requests.ts` and `postman-body-schema.ts`, which
 * describe the collection requests that the converter folded into one
 * OpenAPI operation because they share a method and a path.
 */
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** A decoded JSON value of a request body; narrowed before every use. */
export type BodyValue = JsonObject[string]

/** One collection request that was folded into a merged operation. */
export type RequestVariant = {
  /** Request name as the collection author wrote it. */
  readonly name: string

  /** JSON Pointer of the collection item that owns the request. */
  readonly pointer: string

  /** Canonical text of the request's auth, body, headers and query. */
  readonly signature: string

  /** True when the request has a raw body that parses as JSON. */
  readonly hasJsonBody: boolean

  /**
   * The raw body: parsed when `hasJsonBody` is true, the text when it only
   * looks like JSON (unquoted variables), and `undefined` otherwise.
   */
  readonly body: BodyValue
}

/** An operation that several collection requests were folded into. */
export type MergedOperation = {
  /** Lower-case HTTP method. */
  readonly method: string

  /** Normalized OpenAPI path template. */
  readonly path: string

  /** The folded requests in collection order; always two or more. */
  readonly variants: readonly RequestVariant[]

  /** True when the requests do not all share one name. */
  readonly renamed: boolean
}

/** A collection request located inside the collection tree. */
export type LocatedRequest = {
  /** JSON Pointer of the collection item that owns the request. */
  readonly pointer: string

  /** Child indexes leading from the collection root to the item. */
  readonly indexPath: readonly number[]

  /** Request name as the collection author wrote it. */
  readonly name: string
}
