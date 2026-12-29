/**
 * Finds JSON Schema keywords the generated TypeScript types cannot express
 * (`not`, `if`/`then`/`else`, `patternProperties`, `propertyNames`, ...).
 * These keywords only narrow a value, so the model parser in `getModel.ts`
 * leaves them out and the generated type is wider than the contract. This
 * module walks a schema the way the parser does and returns one non-blocking
 * `warning` per keyword location; `getUnsupportedOpenApiIssues` adds them to
 * the client's issues next to the findings that do block generation. The same
 * rule covers operation metadata the SDK has no output for (response `links`,
 * `callbacks`): `omittedFeatureWarning` reports it without blocking.
 */
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import type { GenerationIssue } from '@specemit/sdk-generator-shared/types/issues'
import { pointerSegment } from '../../common/parser/parseLocation'
import type { SchemaFeatureScope } from './getModel.schemaFeatures.types'

/** Stable code of a narrowing keyword left out of a generated type. */
export const widenedSchemaFeatureCode = 'unsupported-schema-feature'

/** Narrowing keywords without a TypeScript counterpart. */
const narrowingSchemaFeatures = [
  'contains',
  'dependentRequired',
  'dependentSchemas',
  'else',
  'if',
  'maxContains',
  'minContains',
  'not',
  'patternProperties',
  'propertyNames',
  'then',
  'unevaluatedItems',
  'unevaluatedProperties',
] as const

/** Composition keywords whose members are walked as schemas. */
const compositions = ['allOf', 'anyOf', 'oneOf'] as const

/**
 * Describe one keyword that was left out of the generated type.
 * @param feature - The keyword found on the schema.
 * @param scope - Location of the schema that carries it.
 * @returns A non-blocking warning pointing at the keyword.
 */
const widenedFeatureIssue = (
  feature: string,
  scope: SchemaFeatureScope,
): GenerationIssue => ({
  blocking: false,
  code: widenedSchemaFeatureCode,
  message: `Schema feature "${feature}" has no TypeScript counterpart; the generated type is wider than the schema.`,
  severity: 'warning',
  sourceLocation: {
    kind: scope.schemaName ? 'schema' : 'openapi',
    pointer: `${scope.pointer}/${feature}`,
    schemaName: scope.schemaName,
  },
})

/**
 * Collect the narrowing keywords of a schema and of the schemas it contains.
 * @param schema - Schema to inspect; `null` or a reference object yields nothing of its own.
 * @param scope - JSON Pointer of `schema` and the component it belongs to.
 * @returns Warnings in document order; properties, `items` and composition members are included.
 */
export const widenedSchemaFeatureIssues = (
  schema: OpenApiSchema | null | undefined,
  scope: SchemaFeatureScope,
): GenerationIssue[] => {
  if (!schema) return []
  const own = narrowingSchemaFeatures
    .filter((feature) => feature in schema)
    .map((feature) => widenedFeatureIssue(feature, scope))
  const properties = Object.entries(schema.properties ?? {}).flatMap(
    ([name, property]) =>
      widenedSchemaFeatureIssues(property, {
        ...scope,
        pointer: `${scope.pointer}/properties/${pointerSegment(name)}`,
      }),
  )
  const items =
    schema.items && !Array.isArray(schema.items)
      ? widenedSchemaFeatureIssues(schema.items, {
          ...scope,
          pointer: `${scope.pointer}/items`,
        })
      : []
  const composed = compositions.flatMap((key) =>
    (schema[key] ?? []).flatMap((member, index) =>
      widenedSchemaFeatureIssues(member, {
        ...scope,
        pointer: `${scope.pointer}/${key}/${index}`,
      }),
    ),
  )
  return [...own, ...properties, ...items, ...composed]
}

/**
 * Report a contract feature the SDK leaves out instead of failing on it.
 * @param issue - Finding for a feature that adds nothing the generated
 * operation needs, such as response `links` or `callbacks`.
 * @returns The same finding as a non-blocking warning.
 */
export const omittedFeatureWarning = (
  issue: GenerationIssue,
): GenerationIssue => ({ ...issue, blocking: false, severity: 'warning' })
