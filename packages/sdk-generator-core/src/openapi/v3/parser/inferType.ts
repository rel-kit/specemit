import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'

/**
 * Infer type for openapi parsing.
 * @param definition - Source contract definition whose constraints and references inform this result.
 * @param definitionTypes - Source schema type alternatives, including null when declared.
 * @returns The `"enum" | undefined` result.
 */
export const inferType = (
  definition: OpenApiSchema,
  definitionTypes: string[],
) => {
  if (definition.enum && !definitionTypes.includes('boolean')) {
    return 'enum'
  }
  return undefined
}

/**
 * Test definition type nullable under the openapi parsing contract.
 * @param definition - Source contract definition whose constraints and references inform this result.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isDefinitionTypeNullable = (
  definition: Pick<OpenApiSchema, 'type'>,
) => getDefinitionTypes(definition).includes('null')

/**
 * Tell whether an `enum` leaves `null` out of the values it lists.
 * @param definition - Source schema; only its `enum` keyword is read.
 * @returns True for an `enum` array without a `null` entry.
 */
export const isEnumWithoutNull = (
  definition: Pick<OpenApiSchema, 'enum'>,
): boolean =>
  Array.isArray(definition.enum) &&
  !definition.enum.some((value) => value === null)

/**
 * Tell whether a schema admits `null`, the way its validator does.
 * @param definition - Source contract definition whose constraints and references inform this result.
 * @returns True for OpenAPI 3.0 `nullable: true`, or for a `type` array that
 * lists `null` unless an `enum` then excludes it.
 * @remarks
 * JSON Schema applies `type` and `enum` together, so `type: ['string', 'null']`
 * with an `enum` that has no `null` rejects `null`. The generated type follows
 * the same rule so it never admits a value the validator refuses.
 */
export const isDefinitionNullable = (
  definition: Pick<OpenApiSchema, 'enum' | 'nullable' | 'type'>,
) =>
  definition.nullable === true ||
  (isDefinitionTypeNullable(definition) && !isEnumWithoutNull(definition))

/**
 * Resolve definition types from the supplied openapi parsing inputs.
 * @param options - Options controlling this operation under the owning domain contract.
 * @returns The `string[]` result.
 */
export const getDefinitionTypes = ({ type }: Pick<OpenApiSchema, 'type'>) => {
  if (Array.isArray(type)) {
    return type
  }
  if (type) {
    return [type]
  }
  return []
}
