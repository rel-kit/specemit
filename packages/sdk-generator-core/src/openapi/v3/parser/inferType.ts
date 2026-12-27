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
 * Test definition nullable under the openapi parsing contract.
 * @param definition - Source contract definition whose constraints and references inform this result.
 * @returns True when the documented predicate holds; false otherwise.
 */
export const isDefinitionNullable = (
  definition: Pick<OpenApiSchema, 'nullable' | 'type'>,
) => definition.nullable === true || isDefinitionTypeNullable(definition)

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
