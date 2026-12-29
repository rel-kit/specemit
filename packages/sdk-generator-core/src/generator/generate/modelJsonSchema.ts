/**
 * Turns a parsed `Model` back into the JSON Schema that the validator emitter
 * in `schemaEmitter.ts` reads. Component schemas reach the emitter as written
 * in the contract; schemas declared inline in an operation (parameters,
 * request bodies, responses and everything nested in them) only exist as
 * models, so `oop.ts` projects them through this module before emitting the
 * `input` and `output` validators of a resource.
 *
 * The projection follows JSON Schema for undeclared keys: an object accepts
 * them unless the contract says `additionalProperties: false`, and a schema
 * under `additionalProperties` constrains their values. The parser records
 * that choice on `Model.additionalProperties`. The `[key: string]` entry it
 * adds to `properties` exists only so the TypeScript type gets an index
 * signature and is never a property of the validated object.
 *
 * Every function is pure and synchronous. Recursion is bounded by the nesting
 * of the inline schema; references are emitted as `$ref` and not followed.
 */
import type { Model } from '../../openapi/index'
import { unescapeName } from '../../utils/core/escape'
import {
  compositionKeywords,
  constraintKeywords,
  indexSignatureName,
  scalarSchemas,
} from './modelJsonSchema.keywords'
import type { JsonObject } from './oop.types'

/**
 * Pick the model a container points at.
 * @param link - A model's `link`: the item of an array or the value of a dictionary.
 * @returns The linked model, the first of several, or `undefined` when there is none.
 */
const linkedModel = (link: Model['link']): Model | undefined =>
  (Array.isArray(link) ? link[0] : link) ?? undefined

/**
 * Tell whether a schema accepts every value.
 * @param schema - Projected schema of a dictionary value or of undeclared keys.
 * @returns True for a schema without keywords.
 */
const acceptsAnything = (schema: JsonObject): boolean =>
  Object.keys(schema).length === 0

/**
 * Project how an object treats the keys it does not declare.
 * @param model - Object model whose `additionalProperties` the parser recorded.
 * @returns `additionalProperties: false` for a closed object, the value schema
 * for constrained keys, and no keyword when any value is accepted, which the
 * emitter renders as a loose object.
 */
const undeclaredKeys = (model: Model): JsonObject => {
  const policy = model.additionalProperties
  if (policy === false) return { additionalProperties: false }
  if (policy === undefined || policy === true) return {}
  const value = modelJsonSchema(policy)
  return acceptsAnything(value) ? {} : { additionalProperties: value }
}

/**
 * Project an array model.
 * @param model - Model exported as `array`.
 * @returns An array schema whose `items` come from the linked model, the
 * referenced component, or the scalar base type, in that order.
 */
const arraySchema = (model: Model): JsonObject => {
  const item = linkedModel(model.link)
  const reference = model.$refs[0]
  if (item) return { type: 'array', items: modelJsonSchema(item) }
  if (reference) return { type: 'array', items: { $ref: reference } }
  return { type: 'array', items: model.base ? { type: model.base } : {} }
}

/**
 * Project the value type of a dictionary.
 * @param model - Model exported as `dictionary`.
 * @returns The schema of the linked value model, a `$ref` to the component when the value is a bare reference, or an empty schema when the values are unconstrained.
 */
const dictionaryValueSchema = (model: Model): JsonObject => {
  const value = linkedModel(model.link)
  if (value) return modelJsonSchema(value)
  const [reference] = model.$refs
  return reference ? { $ref: reference } : {}
}

/**
 * Project an object that declares no properties of its own.
 * @param model - Model exported as `dictionary`.
 * @returns A closed empty object when the contract forbids further keys, a
 * free-form object when the values are unconstrained, and otherwise an object
 * whose every value follows the linked model or, for a value that is a bare
 * `$ref`, the referenced component.
 */
const dictionarySchema = (model: Model): JsonObject => {
  if (model.additionalProperties === false)
    return { type: 'object', additionalProperties: false }
  const valueSchema = dictionaryValueSchema(model)
  return acceptsAnything(valueSchema)
    ? { type: 'object' }
    : { type: 'object', additionalProperties: valueSchema }
}

/**
 * Project an `allOf`, `anyOf` or `oneOf` model.
 * @param model - Composition model; its branches are its properties, or its
 * link when it has none.
 * @param keyword - JSON Schema keyword of the composition.
 * @returns The composition with each branch projected.
 */
const compositionSchema = (
  model: Model,
  keyword: (typeof compositionKeywords)[keyof typeof compositionKeywords],
): JsonObject => {
  const linked = Array.isArray(model.link) ? model.link : [model.link]
  const branches = model.properties.length
    ? model.properties
    : linked.filter((branch) => branch !== null)
  return { [keyword]: branches.map(modelJsonSchema) }
}

/**
 * Project an object model with declared properties.
 * @param model - Model exported as `interface` that the parser read as an object.
 * @returns An object schema with its declared properties, the required ones,
 * and the undeclared-key rule from `undeclaredKeys`.
 */
const objectSchema = (model: Model): JsonObject => {
  const declared = model.properties.filter(
    (property) => property.name !== indexSignatureName,
  )
  return {
    type: 'object',
    properties: Object.fromEntries(
      declared.map((property) => [
        unescapeName(property.name),
        modelJsonSchema(property),
      ]),
    ),
    required: declared
      .filter((property) => property.isRequired)
      .map((property) => unescapeName(property.name)),
    ...undeclaredKeys(model),
  }
}

/**
 * Project the structure of a model, without its constraints or nullability.
 * @param model - Model that is not a bare reference.
 * @returns The schema for the model's export kind; an empty schema when the
 * contract declared no type, so the validator accepts any value.
 */
const structureSchema = (model: Model): JsonObject => {
  if (model.enum.length) return { enum: model.enum.map(({ value }) => value) }
  if (model.export === 'array') return arraySchema(model)
  if (model.export === 'dictionary') return dictionarySchema(model)
  if (
    model.export === 'all-of' ||
    model.export === 'any-of' ||
    model.export === 'one-of'
  )
    return compositionSchema(model, compositionKeywords[model.export])
  // An `interface` without properties is an object only when the parser saw
  // one; otherwise it is the untyped schema `{}`.
  const isObject =
    model.properties.length > 0 ||
    (model.export === 'interface' && model.additionalProperties !== undefined)
  if (isObject) return objectSchema(model)
  return { ...scalarSchemas[model.type || model.base] }
}

/**
 * Recover a `pattern` as the contract wrote it.
 * @param pattern - Pattern of a parsed model, which the parser's `getPattern` escaped for a single-quoted string literal (`\\d` for `\d`, `\'` for `'`).
 * @returns The regular expression source, so the validator emitter escapes it once and `\d` still means a digit.
 */
const sourcePattern = (pattern: string): string =>
  pattern.replace(/\\(['\\])/g, '$1')

/**
 * Project a parsed model into the JSON Schema its validator is emitted from.
 * @param model - Parameter, request body, response or nested inline model.
 * @returns A `$ref` for a reference model; otherwise the model's structure
 * with its validation keywords, wrapped in `anyOf` with `null` when nullable.
 * @example
 * ```ts
 * // `payload` is the model of the inline schema `{ type: 'object' }`.
 * modelJsonSchema(payload) // { type: 'object' }, emitted as z.looseObject({})
 * ```
 */
export const modelJsonSchema = (model: Model): JsonObject => {
  const reference = model.$refs[0]
  if (model.export === 'reference' && reference) return { $ref: reference }
  const schema = structureSchema(model)
  for (const keyword of constraintKeywords)
    if (model[keyword] !== undefined) schema[keyword] = model[keyword]
  if (typeof model.pattern === 'string')
    schema.pattern = sourcePattern(model.pattern)
  return model.isNullable ? { anyOf: [schema, { type: 'null' }] } : schema
}
