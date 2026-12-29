/**
 * Tells whether a request body schema describes structured data (an object,
 * an array, or a `oneOf`/`anyOf` whose every member is one of those) as
 * opposed to a string, raw bytes or nothing. A request body declared only
 * under the any-type wildcard names no type to send; `getRequestContent.ts`
 * asks this module and sends a structured body as `application/json`, while
 * a string or binary schema under the wildcard stays raw content (issue 59).
 * References are followed into `components.schemas` only, for a bounded
 * number of steps, and unions for a bounded number of levels, so a cycle or
 * a dangling reference ends as "not structured". Pure and synchronous.
 */
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'

/** Prefix of a reference to a named schema. */
const schemaPrefix = '#/components/schemas/'

/** Longest chain of `$ref` steps followed before a schema counts as unresolved. */
const maxReferenceSteps = 16

/** Levels of nested `oneOf`/`anyOf` followed before a union counts as not structured. */
const maxUnionDepth = 4

/**
 * Follow a schema through its references.
 * @param openApi - Document whose `components.schemas` the references name.
 * @param schema - Schema as written, possibly a Reference Object.
 * @returns The first schema without `$ref`, or `undefined` when a reference is remote, dangling or longer than the step limit.
 */
const resolveSchema = (
  openApi: OpenApi,
  schema: OpenApiSchema,
): OpenApiSchema | undefined => {
  let current: OpenApiSchema | undefined = schema
  for (let step = 0; step < maxReferenceSteps && current; step += 1) {
    const reference: string | undefined = current.$ref
    if (reference === undefined) return current
    if (!reference.startsWith(schemaPrefix)) return undefined
    const name: string = decodeURIComponent(
      reference.slice(schemaPrefix.length),
    )
      .replace(/~1/g, '/')
      .replace(/~0/g, '~')
    current = openApi.components?.schemas?.[name]
  }
  return undefined
}

/**
 * Tell whether a schema describes an object or an array.
 * @param openApi - Document the schema belongs to, used to follow `$ref`.
 * @param schema - Schema of a request body media type.
 * @param depth - Union levels already entered.
 * @returns True for a schema whose `type` is or includes `object` or `array`, for an untyped schema with `properties`, `additionalProperties`, `items` or `allOf`, and for an untyped `oneOf` or `anyOf` whose every member is structured. False for scalars, unresolved references, a union with a scalar member and a union nested deeper than the limit.
 */
export const isStructuredSchema = (
  openApi: OpenApi,
  schema: OpenApiSchema,
  depth = 0,
): boolean => {
  const resolved = resolveSchema(openApi, schema)
  if (!resolved) return false
  const types = [resolved.type ?? []].flat()
  if (types.length > 0)
    return types.includes('object') || types.includes('array')
  if (
    resolved.properties !== undefined ||
    resolved.additionalProperties !== undefined ||
    resolved.items !== undefined ||
    resolved.allOf !== undefined
  )
    return true
  const members = resolved.oneOf ?? resolved.anyOf ?? []
  return (
    members.length > 0 &&
    depth < maxUnionDepth &&
    members.every((member) => isStructuredSchema(openApi, member, depth + 1))
  )
}
