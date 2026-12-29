/**
 * Infers a JSON Schema from the example bodies of requests that were folded
 * into one operation. The converter leaves such a body as a bare
 * `{ type: object }`; with several real payloads at hand the import can say
 * which fields exist and which of them every variant sends.
 *
 * `schemaOf` describes one decoded JSON value and `mergeBodySchemas` combines
 * the descriptions of several bodies. Object properties are the union over
 * the bodies. A property is `required` only when two or more different
 * bodies were given and every object at that position has it; the caller
 * removes duplicate bodies first, so one example sent twice never makes a
 * field mandatory. Nothing inside an array is ever `required`: the elements
 * of one example's array are samples of the same list, not separate
 * requests. A string that is just a Postman variable (`{{profile_id}}`)
 * stands for a runtime value of any type and yields an unconstrained schema.
 * All functions are pure; `postman-merged-requests.ts` is the caller.
 */
import {
  isRecord,
  record,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { JsonObject } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import type { BodyValue } from './postman-merged-requests.types'

/** A value that is exactly one Postman variable. */
const variableOnly = /^\{\{[^{}]+\}\}$/

/**
 * Describe one decoded JSON value.
 * @param value - Example value taken from a request body.
 * @returns Its schema: a primitive type, an array with merged item schemas,
 * an object with a schema per property, or `{}` for a variable placeholder.
 * No object inside it carries `required`.
 */
export const schemaOf = (value: BodyValue): JsonObject => {
  if (value === null) return { type: 'null' }
  if (Array.isArray(value))
    return { type: 'array', items: mergeSchemas(value.map(schemaOf), false) }
  if (isRecord(value))
    return {
      type: 'object',
      properties: Object.fromEntries(
        Object.entries(value).map(([key, child]) => [key, schemaOf(child)]),
      ),
    }
  if (typeof value === 'string')
    return variableOnly.test(value.trim()) ? {} : { type: 'string' }
  if (typeof value === 'number')
    return { type: Number.isInteger(value) ? 'integer' : 'number' }
  return typeof value === 'boolean' ? { type: 'boolean' } : {}
}

/**
 * Combine object schemas into one.
 * @param objects - Object schemas produced by `schemaOf` or this function.
 * @param acrossBodies - True when each object comes from a different body.
 * @returns An object schema with every property seen and, when
 * `acrossBodies` holds and two or more objects were given, the properties
 * all of them have as `required`.
 */
const mergeObjects = (
  objects: readonly JsonObject[],
  acrossBodies: boolean,
): JsonObject => {
  const lists = objects.map((item) => Object.entries(record(item.properties)))
  const names = [...new Set(lists.flatMap((list) => list.map(([key]) => key)))]
  const properties = Object.fromEntries(
    names.map((name) => [
      name,
      mergeSchemas(
        lists.flatMap((list) =>
          list.flatMap(([key, schema]) =>
            key === name && isRecord(schema) ? [schema] : [],
          ),
        ),
        acrossBodies,
      ),
    ]),
  )
  const required = names.filter((name) =>
    lists.every((list) => list.some(([key]) => key === name)),
  )
  const mandatory = acrossBodies && objects.length > 1 && required.length > 0
  return { type: 'object', properties, ...(mandatory ? { required } : {}) }
}

/**
 * Combine the schemas of several example values.
 * @param schemas - Schemas produced by `schemaOf` or this function.
 * @param acrossBodies - True while every schema comes from a different body;
 * it turns false below an array.
 * @returns One schema that accepts every example: `{}` when there is none or
 * any of them is unconstrained, a single schema when they agree on the kind
 * of value, otherwise `anyOf` with one entry per kind. `integer` and
 * `number` combine to `number`.
 */
const mergeSchemas = (
  schemas: readonly JsonObject[],
  acrossBodies: boolean,
): JsonObject => {
  if (schemas.length === 0 || schemas.some((item) => item.type === undefined))
    return {}
  const ofType = (type: string) => schemas.filter((item) => item.type === type)
  const primitives = new Set(
    schemas.flatMap(({ type }) =>
      typeof type === 'string' && type !== 'object' && type !== 'array'
        ? [type]
        : [],
    ),
  )
  if (primitives.has('number')) primitives.delete('integer')
  const kinds: JsonObject[] = [...primitives].map((type) => ({ type }))
  if (ofType('object').length > 0)
    kinds.push(mergeObjects(ofType('object'), acrossBodies))
  if (ofType('array').length > 0)
    kinds.push({
      type: 'array',
      items: mergeSchemas(
        ofType('array').flatMap((item) =>
          isRecord(item.items) ? [item.items] : [],
        ),
        false,
      ),
    })
  const [only] = kinds
  return kinds.length === 1 && only ? only : { anyOf: kinds }
}

/**
 * Infer one schema from the JSON bodies of merged requests.
 * @param bodies - Decoded bodies, each different from the others.
 * @returns The union schema; top-level and nested object properties are
 * `required` when two or more bodies were given and all of them send it.
 */
export const mergeBodySchemas = (bodies: readonly BodyValue[]): JsonObject =>
  mergeSchemas(bodies.map(schemaOf), true)
