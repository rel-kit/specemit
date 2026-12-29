/**
 * Chooses which of a request body's media types the generated method sends.
 * `getContent` ranks media types by a fixed list that suits responses; for a
 * request that order put `application/json-patch+json` ahead of
 * `application/json` and ignored the order the contract lists the others in.
 *
 * A request body uses, in this order: `application/json`;
 * `application/merge-patch+json`; the first other JSON type that is not
 * `application/json-patch+json`; `application/json-patch+json` when it is the
 * only JSON type; the first listed form encoding
 * (`application/x-www-form-urlencoded` or `multipart/form-data`); the first
 * listed type with a schema. JSON Patch comes last among the JSON types
 * because its body is an array of operations, while the method's typed input
 * is usually the resource object: a Kubernetes PATCH lists it first and merge
 * patch second, and merge patch is what an object body means. A body without
 * any schema falls back to `getContent`, which also handles raw binary
 * content.
 *
 * The any-type wildcard names no type to send, so a concrete type listed
 * beside it is chosen first, by the order above. When the wildcard is the
 * only type the body lists and its schema is an object, an array or a union
 * of those, the body is sent as `application/json`, which is how the
 * method's typed input is serialized; a string or binary schema under the
 * wildcard stays as declared. A partial range such as `multipart/*` or
 * `application/*` is treated like any other listed type.
 * `getOperationRequestBody.ts` is the only caller; a caller of the generated
 * method can still send another JSON type with a per-call `Content-Type`
 * header.
 */
import type { Dictionary } from '@specemit/sdk-generator-shared/openapi/common/interfaces/Dictionary'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiMediaType } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiMediaType'
import { getContent } from './getContent'
import type { Content } from './getContent.types'
import { isStructuredSchema } from './structuredSchema'

/**
 * Strip the parameters from a media type.
 * @param mediaType - Declared media type, such as `text/plain; charset=utf-8`.
 * @returns The lower-case type and subtype.
 */
const baseType = (mediaType: string): string =>
  (mediaType.split(';')[0] ?? '').trim().toLowerCase()

/**
 * Tell whether the runtime serializes a media type as JSON.
 * @param mediaType - Declared media type.
 * @returns True for `application/json`, `text/json` and every `+json` type.
 */
const isJson = (mediaType: string): boolean => {
  const type = baseType(mediaType)
  return (
    type === 'application/json' ||
    type === 'text/json' ||
    type.endsWith('+json')
  )
}

/**
 * Tell whether a media type is one of the form encodings.
 * @param mediaType - Declared media type.
 * @returns True for URL-encoded and multipart forms.
 */
const isForm = (mediaType: string): boolean =>
  ['application/x-www-form-urlencoded', 'multipart/form-data'].includes(
    baseType(mediaType),
  )

/**
 * Tell whether a media type is the any-type wildcard.
 * @param mediaType - Declared media type.
 * @returns True for the type whose type and subtype are both `*`, with or without parameters; false for a concrete type and for a partial range such as `multipart/*`.
 */
const isAnyType = (mediaType: string): boolean => baseType(mediaType) === '*/*'

/**
 * Choose the JSON media type a request body is sent as.
 * @param listed - Media types with a schema, in declared order.
 * @returns `application/json`, else merge patch, else the first JSON type
 * other than JSON Patch, else JSON Patch; `undefined` without a JSON type.
 */
const preferredJson = (listed: readonly string[]): string | undefined => {
  const json = listed.filter(isJson)
  const named = (type: string) =>
    json.find((mediaType) => baseType(mediaType) === type)
  return (
    named('application/json') ??
    named('application/merge-patch+json') ??
    json.find(
      (mediaType) => baseType(mediaType) !== 'application/json-patch+json',
    ) ??
    json[0]
  )
}

/**
 * Choose the media type and schema of a request body.
 * @param openApi - Document the body belongs to; passed to `getContent`.
 * @param content - The body's `content` map, in declared order.
 * @returns The chosen media type as written with its schema, or `null` when
 * the body declares no usable content.
 */
export const getRequestContent = (
  openApi: OpenApi,
  content: Dictionary<OpenApiMediaType>,
): Content | null => {
  const listed = Object.keys(content).filter((mediaType) =>
    Boolean(content[mediaType]?.schema),
  )
  const named = listed.filter((mediaType) => !isAnyType(mediaType))
  const pool = named.length > 0 ? named : listed
  const chosen = preferredJson(pool) ?? pool.find(isForm) ?? pool[0]
  const schema = chosen === undefined ? undefined : content[chosen]?.schema
  if (chosen === undefined || !schema) return getContent(openApi, content)
  // Chosen only when every listed type is the wildcard.
  return isAnyType(chosen) && isStructuredSchema(openApi, schema)
    ? { mediaType: 'application/json', schema }
    : { mediaType: chosen, schema }
}
