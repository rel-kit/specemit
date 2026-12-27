import type { Content } from './getContent.types'
export type { Content } from './getContent.types'
import type { Dictionary } from '@specemit/sdk-generator-shared/openapi/common/interfaces/Dictionary'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiMediaType } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiMediaType'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'

/**
 * Supported media types used by openapi parsing.
 */
const SUPPORTED_MEDIA_TYPES = [
  'application/json-patch+json',
  'application/json',
  'application/ld+json',
  'application/octet-stream',
  'application/problem+json',
  'application/x-www-form-urlencoded',
  'text/json',
  'text/plain',
  'multipart/form-data',
  'multipart/mixed',
  'multipart/related',
  'multipart/batch',
]

/**
 * Clean media type for openapi parsing.
 * @param mediaType - Selected content type used to choose decoding, serialization or verification.
 * @returns The `string` result.
 */
const cleanMediaType = (mediaType: string): string =>
  (mediaType.split(';')[0] ?? '').trim()

/**
 * Test supported media type under the openapi parsing contract.
 * @param mediaType - Selected content type used to choose decoding, serialization or verification.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isSupportedMediaType = (mediaType: string): boolean => {
  const mediaTypeName = cleanMediaType(mediaType)
  return (
    SUPPORTED_MEDIA_TYPES.includes(mediaTypeName) ||
    mediaTypeName.endsWith('+json') ||
    Boolean(mediaTypeName)
  )
}

/**
 * Test schema under the openapi parsing contract.
 * @param mediaType - Selected content type used to choose decoding, serialization or verification.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const hasSchema = (mediaType: OpenApiMediaType | undefined): boolean =>
  Boolean(mediaType?.schema)

/**
 * Test supported media type with schema under the openapi parsing contract.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const hasSupportedMediaTypeWithSchema = (
  content: Dictionary<OpenApiMediaType> | undefined,
): boolean =>
  Object.entries(content ?? {}).some(
    ([mediaType, value]) => hasSchema(value) && isSupportedMediaType(mediaType),
  )

/**
 * Resolve content from the supplied openapi parsing inputs.
 * @param openApi - OpenAPI document used to resolve models, references and operation semantics.
 * @param content - Exact text or bytes consumed by this boundary.
 * @returns The `Content | null` result.
 */
export const getContent = (
  openApi: OpenApi,
  content: Dictionary<OpenApiMediaType>,
): Content | null => {
  /**
   * Supported media types for openapi parsing.
   */
  const supportedMediaTypes = Object.keys(content).filter((mediaType) =>
    isSupportedMediaType(mediaType),
  )

  /**
   * Basic media type with schema for openapi parsing.
   */
  const basicMediaTypeWithSchema = [
    ...SUPPORTED_MEDIA_TYPES.filter((mediaType) =>
      supportedMediaTypes.includes(mediaType),
    ),
    ...supportedMediaTypes.filter(
      (mediaType) => !SUPPORTED_MEDIA_TYPES.includes(mediaType),
    ),
  ].find((mediaType) => Boolean(content[mediaType]?.schema))
  if (basicMediaTypeWithSchema) {
    const mediaType = content[basicMediaTypeWithSchema]
    if (!mediaType?.schema) {
      return null
    }
    return {
      mediaType: basicMediaTypeWithSchema,
      schema: mediaType.schema as OpenApiSchema,
    }
  }

  /**
   * First media type with schema for openapi parsing.
   */
  const firstMediaTypeWithSchema = Object.keys(content).find((mediaType) =>
    Boolean(content[mediaType]?.schema),
  )
  if (firstMediaTypeWithSchema) {
    const mediaType = content[firstMediaTypeWithSchema]
    if (!mediaType?.schema) {
      return null
    }
    return {
      mediaType: firstMediaTypeWithSchema,
      schema: mediaType.schema as OpenApiSchema,
    }
  }
  // OpenAPI 3.1 raw binary content intentionally has no JSON Schema.
  if (Object.hasOwn(content, 'application/octet-stream')) {
    return {
      mediaType: 'application/octet-stream',
      schema: { type: 'string', format: 'binary' },
    }
  }
  return null
}
