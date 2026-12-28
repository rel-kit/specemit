/**
 * Runtime checks for narrowing keywords that have no Zod or Valibot builder:
 * `not`, `propertyNames` and `dependentRequired`. `createMcpSchemaEmitter`
 * takes these keywords off a schema before it emits the rest, emits the
 * sub-schemas with its own recursion, and wraps the result with the check
 * built here. Each predicate is a plain arrow function so the validator
 * library types its `value` parameter; the sub-validator expression sits
 * inside it, as the emitter's `oneOf` check already does.
 *
 * `propertyNames` and `dependentRequired` constrain objects only; like JSON
 * Schema, the generated checks pass every other value.
 */
import type {
  JsonObject,
  SchemaBackend,
  SchemaCheck,
} from './schemaEmitter.types'

/** Source of the guard that lets non-object values pass an object-only check. */
const notAnObject =
  "typeof value !== 'object' || value === null || Array.isArray(value)"

/**
 * Source of an expression telling whether `value` passes a validator.
 * @param backend - Validator library the generated module imports.
 * @param validator - Source of the validator expression.
 * @param value - Source of the value to test.
 * @returns Boolean expression source.
 */
const passes = (
  backend: SchemaBackend,
  validator: string,
  value: string,
): string =>
  backend === 'zod'
    ? `(${validator}).safeParse(${value}).success`
    : `v.safeParse(${validator}, ${value}).success`

/**
 * Attach checks to an emitted schema.
 * @param backend - Validator library the generated module imports.
 * @param schema - Emitted schema source to refine.
 * @param checks - Checks to apply, in order.
 * @returns Schema source that also runs every check.
 */
const refine = (
  backend: SchemaBackend,
  schema: string,
  checks: ReadonlyArray<SchemaCheck>,
): string => {
  if (backend === 'zod')
    return checks.reduce(
      (source, check) =>
        `${source}.refine(${check.predicate}, ${JSON.stringify(check.message)})`,
      schema,
    )
  const calls = checks.map(
    (check) => `v.check(${check.predicate}, ${JSON.stringify(check.message)})`,
  )
  return `v.pipe(${[schema, ...calls].join(', ')})`
}

/**
 * Build the check for one refinement keyword.
 * @param backend - Validator library the generated module imports.
 * @param keyword - `not`, `propertyNames` or `dependentRequired`.
 * @param argument - Emitted sub-schema source, or the JSON of the dependency map.
 * @returns The check; `argument` is evaluated inside its predicate.
 */
const checkFor = (
  backend: SchemaBackend,
  keyword: string,
  argument: string,
): SchemaCheck => {
  if (keyword === 'not')
    return {
      predicate: `(value) => !${passes(backend, argument, 'value')}`,
      message: 'Expected a value that does not match the excluded schema',
    }
  if (keyword === 'propertyNames')
    return {
      predicate: `(value) => ${notAnObject} || Object.keys(value).every((key) => ${passes(backend, argument, 'key')})`,
      message: 'Expected every property name to match the name schema',
    }
  return {
    predicate: `(value) => ${notAnObject} || Object.entries(${argument}).every(([key, needed]) => !(key in value) || needed.every((name) => name in value))`,
    message: 'Expected the properties required by a present property',
  }
}

/**
 * Take the refinement keywords off a schema and return how to apply them.
 * @param backend - Validator library the generated module imports.
 * @param schema - Schema copy owned by the emitter; `not`, `propertyNames`
 * and an object-valued `dependentRequired` are deleted from it.
 * @param emitChild - Emits a sub-schema found under a keyword of `schema`.
 * @returns A function that wraps the emitted remainder of `schema` with the
 * checks, or `undefined` when the schema has none of the keywords.
 */
export const takeRefinements = (
  backend: SchemaBackend,
  schema: JsonObject,
  emitChild: (child: JsonObject[string], keyword: string) => string,
): ((base: string) => string) | undefined => {
  const checks: SchemaCheck[] = []
  for (const keyword of ['not', 'propertyNames'] as const) {
    if (schema[keyword] === undefined) continue
    checks.push(checkFor(backend, keyword, emitChild(schema[keyword], keyword)))
    delete schema[keyword]
  }
  const dependencies = schema.dependentRequired
  if (dependencies && typeof dependencies === 'object') {
    checks.push(
      checkFor(backend, 'dependentRequired', JSON.stringify(dependencies)),
    )
    delete schema.dependentRequired
  }
  return checks.length ? (base) => refine(backend, base, checks) : undefined
}
