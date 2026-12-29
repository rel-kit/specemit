import type {
  JsonObject,
  SchemaDiagnostic,
  SchemaBackend,
  Direction,
} from './schemaEmitter.types'
export type { SchemaBackend } from './schemaEmitter.types'
import camelCase from 'camelcase'
import { binaryPartMarker } from './multipartBinary'
import { emitTupleSchema } from './schemaEmitter.tuple'
import { noteWidenedSchema } from './schemaEmitter.diagnostics'
import {
  dropRestatedDefaults,
  inertKeywords,
  inferSchemaType,
  isUnicodePattern,
  projectedSchemaKeywords,
  withEnumType,
} from './schemaEmitter.keywords'
import { takeRefinements } from './schemaEmitter.refinements'

/**
 * Test record under the SDK generation contract.
 * @param value - Value examined or transformed by the declared operation.
 * @returns True when the documented predicate holds; false otherwise.
 */
const isRecord = (value: unknown): value is JsonObject =>
  value !== null && typeof value === 'object' && !Array.isArray(value)

/**
 * Record for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `JsonObject` result.
 */
const record = (value: unknown): JsonObject => (isRecord(value) ? value : {})

/**
 * Pointer token for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const pointerToken = (value: string): string =>
  value.replace(/~/g, '~0').replace(/\//g, '~1')

/**
 * Stable json for SDK generation.
 * @param value - Value examined or transformed by the declared operation.
 * @returns The `string` result.
 */
const stableJson = (value: unknown): string =>
  `${JSON.stringify(
    value,
    (_key, child: unknown) =>
      isRecord(child)
        ? Object.fromEntries(
            Object.keys(child)
              .sort()
              .map((key) => [key, child[key]]),
          )
        : child,
    2,
  )}\n`

/**
 * Failure for SDK generation.
 * @param message - Human-readable diagnostic text; telemetry omits sensitive payloads.
 * @param pointer - JSON Pointer identifying the relevant source location.
 * @returns The `Error` result.
 */
const failure = (message: string, pointer?: string): Error =>
  new Error(pointer ? `${message} (${pointer})` : message)

/**
 * Resolve pointer according to the SDK generation contract.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param reference - Source reference or immutable revision resolved against the supplied context.
 * @returns The `unknown` result.
 */
const resolvePointer = (document: JsonObject, reference: string): unknown => {
  if (reference === '#') return document
  if (!reference.startsWith('#/'))
    throw failure('Only internal JSON Pointer references are supported.')
  let value: unknown = document
  for (const token of reference.slice(2).split('/')) {
    const key = decodeURIComponent(token)
      .replace(/~1/g, '/')
      .replace(/~0/g, '~')
    if (!isRecord(value) || !Object.hasOwn(value, key))
      throw failure('Internal reference does not exist.', reference.slice(1))
    value = value[key]
  }
  return value
}

/**
 * Annotation keywords used by SDK generation.
 */
const annotationKeywords = new Set([
  'title',
  'description',
  '$schema',
  '$id',
  '$anchor',
  'default',
  'example',
  'examples',
  'deprecated',
  'readOnly',
  'writeOnly',
  'discriminator',
  'xml',
  'externalDocs',
])

/**
 * Supported keywords used by SDK generation.
 */
const supportedKeywords = new Set([
  '$ref',
  'type',
  'enum',
  'const',
  'properties',
  'required',
  'additionalProperties',
  'items',
  'prefixItems',
  'allOf',
  'anyOf',
  'oneOf',
  'nullable',
  'format',
  'minimum',
  'maximum',
  'exclusiveMinimum',
  'exclusiveMaximum',
  'multipleOf',
  'minLength',
  'maxLength',
  'pattern',
  'minItems',
  'maxItems',
  'uniqueItems',
  'minProperties',
  'maxProperties',
])

/**
 * Both emitters consume the same JSON Schema tree; no generated-code translation.
 * @param document - Contract object whose OpenAPI structure and extension data must be retained.
 * @param backend - Selected validator backend whose imports and output syntax are emitted.
 * @param externalReferences - References outside the local declaration set.
 * @returns The computed result under the existing SDK generation contract.
 */
export const createMcpSchemaEmitter = (
  document: JsonObject,
  backend: SchemaBackend,
  externalReferences: ReadonlyMap<string, string> = new Map(),
) => {
  const definitions = new Map<string, string>()
  const recursiveReferences = new Set<string>()
  const referenceNames = new Map<string, string>()
  const usedReferenceNames = new Set<string>()
  const diagnostics: SchemaDiagnostic[] = []
  let needsStableValue = false
  const prefix = backend === 'zod' ? 'z' : 'v'

  /**
   * Call for SDK generation.
   * @param name - Name used by this operation; casing and escaping follow the owning domain rules.
   * @param args - Arguments forwarded in their declared order.
   * @returns The `string` result.
   */
  const call = (name: string, ...args: string[]) =>
    `${prefix}.${name}(${args.join(', ')})`

  /**
   * Literal for SDK generation.
   * @param value - Value examined or transformed by the declared operation.
   * @returns The `string` result.
   */
  const literal = (value: unknown) => JSON.stringify(value)

  /**
   * Unknown for SDK generation.
   * @returns The `string` result.
   */
  const unknown = () => call('unknown')

  /**
   * Reference name for SDK generation.
   * @param reference - Source reference or immutable revision resolved against the supplied context.
   * @param direction - Request or response projection direction for schema constraints.
   * @returns The `string` result.
   */
  const referenceName = (reference: string, direction: Direction): string => {
    const key = `${direction}:${reference}`
    const current = referenceNames.get(key)
    if (current) return current
    const referenceToken = reference.split('/').at(-1) ?? 'Schema'
    const decodedToken = decodeURIComponent(referenceToken)
      .replace(/~1/g, '/')
      .replace(/~0/g, '~')
    const base = `${camelCase(decodedToken, { pascalCase: true })}${camelCase(direction, { pascalCase: true })}Schema`
    let name = base
    let suffix = 2
    while (usedReferenceNames.has(name.toLocaleLowerCase('en-US')))
      name = `${base}${suffix++}`
    usedReferenceNames.add(name.toLocaleLowerCase('en-US'))
    referenceNames.set(key, name)
    return name
  }

  /**
   * Union for SDK generation.
   * @param branches - Schema or type alternatives retained by the composition.
   * @returns The `string` result.
   */
  const union = (branches: string[]) =>
    branches.length === 1
      ? branches[0]!
      : backend === 'zod'
        ? call('union', `[${branches.join(', ')}]`)
        : call('union', `[${branches.join(', ')}]`)

  /**
   * Constrain for SDK generation.
   * @param schema - JSON Schema contract, retaining references and applicable validation keywords.
   * @param check - Validation condition emitted for the selected schema constraint.
   * @param zodMethod - Zod builder method selected for the schema constraint.
   * @param argument - Argument expression inserted into the generated call.
   * @returns The `string` result.
   */
  const constrain = (
    schema: string,
    check: string,
    zodMethod: string,
    argument: unknown,
  ): string =>
    backend === 'zod'
      ? `${schema}.${zodMethod}(${literal(argument)})`
      : call('pipe', schema, call(check, literal(argument)))

  /**
   * Report a constraint the emitted schema leaves out. The schema is widened
   * and generation continues; a narrowing keyword never fails a target.
   * @param subject - What was left out, as the start of a sentence.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @param direction - Request or response projection direction for schema constraints.
   * @returns Completion after the warning is recorded.
   */
  const unsupported = (
    subject: string,
    pointer: string,
    direction: Direction,
  ): void => noteWidenedSchema(diagnostics, subject, pointer, direction)

  /**
   * Emit for SDK generation.
   * @param raw - Unnormalized boundary value to narrow or transform.
   * @param direction - Request or response projection direction for schema constraints.
   * @param pointer - JSON Pointer identifying the relevant source location.
   * @returns The `string` result.
   */
  const emit = (
    raw: unknown,
    direction: Direction,
    pointer: string,
  ): string => {
    if (raw === false) return call('never')
    if (raw === true || raw === undefined) return unknown()
    if (!isRecord(raw)) {
      unsupported('schema that is not an object or boolean', pointer, direction)
      return unknown()
    }
    const schema = { ...raw }
    if (
      schema['x-specemit-binary'] === true ||
      schema[binaryPartMarker] === true
    ) {
      const binarySchema = call(
        'strictObject',
        `{ base64: ${call('string')}, filename: ${call('string')}.optional(), contentType: ${call('string')}.optional() }`,
      )
      // A multipart file field also takes a Blob or File, and plain text as before.
      return schema[binaryPartMarker] === true
        ? union([
            call(backend === 'zod' ? 'instanceof' : 'instance', 'Blob'),
            binarySchema,
            call('string'),
          ])
        : binarySchema
    }
    dropRestatedDefaults(schema)
    // `not`, `propertyNames` and `dependentRequired` become runtime checks
    // around whatever the rest of the schema emits.
    const refine = takeRefinements(backend, schema, (child, keyword) =>
      emit(child, direction, `${pointer}/${keyword}`),
    )
    if (refine) return refine(emit(schema, direction, pointer))
    for (const key of Object.keys(schema))
      if (
        !supportedKeywords.has(key) &&
        !annotationKeywords.has(key) &&
        !inertKeywords.has(key) &&
        !key.startsWith('x-')
      )
        unsupported(
          `constraint ${key}`,
          `${pointer}/${pointerToken(key)}`,
          direction,
        )
    if (typeof schema.$ref === 'string') {
      const reference = schema.$ref
      const name = referenceName(reference, direction)
      const referenced = resolvePointer(document, reference)
      const referencedType = isRecord(referenced) ? referenced.type : undefined
      const external = externalReferences.get(`${direction}:${reference}`)
      if (external) {
        delete schema.$ref
        if (schema.type === undefined && referencedType !== undefined)
          schema.type = referencedType

        /**
         * Remaining for SDK generation.
         */
        const remaining = Object.keys(schema).some((key) =>
          supportedKeywords.has(key),
        )
        return remaining
          ? backend === 'zod'
            ? call('intersection', external, emit(schema, direction, pointer))
            : call(
                'intersect',
                `[${external}, ${emit(schema, direction, pointer)}]`,
              )
          : external
      }
      if (!definitions.has(name)) {
        definitions.set(name, '')
        const content = emit(referenced, direction, reference.slice(1))
        const annotation = recursiveReferences.has(name)
          ? backend === 'zod'
            ? ': z.ZodType<unknown>'
            : ': v.GenericSchema<unknown>'
          : ''
        definitions.set(
          name,
          `export const ${name}${annotation} = ${call('lazy', `() => ${content}`)};`,
        )
      } else if (definitions.get(name) === '') recursiveReferences.add(name)
      delete schema.$ref
      if (schema.type === undefined && referencedType !== undefined)
        schema.type = referencedType

      /**
       * Remaining for SDK generation.
       */
      const remaining = Object.keys(schema).some((key) =>
        supportedKeywords.has(key),
      )
      return remaining
        ? backend === 'zod'
          ? call('intersection', name, emit(schema, direction, pointer))
          : call('intersect', `[${name}, ${emit(schema, direction, pointer)}]`)
        : name
    }
    if (schema.nullable === true) {
      delete schema.nullable
      return call('nullable', emit(schema, direction, pointer))
    }
    if (Array.isArray(schema.type)) {
      return union(
        schema.type.map((type) =>
          emit({ ...schema, type }, direction, pointer),
        ),
      )
    }
    if (schema.const !== undefined) {
      const value = schema.const
      if (value === null) return call('null')
      if (isRecord(value) || Array.isArray(value)) {
        needsStableValue = true
        return backend === 'zod'
          ? `${unknown()}.refine(value => stableValue(value) === ${literal(stableJson(value).trim())})`
          : call(
              'pipe',
              unknown(),
              call(
                'check',
                `value => stableValue(value) === ${literal(stableJson(value).trim())}`,
              ),
            )
      }
      return call('literal', literal(value))
    }
    if (Array.isArray(schema.enum)) {
      if (!schema.enum.length) return call('never')

      /**
       * Enum schema for SDK generation.
       */
      const enumSchema = union(
        schema.enum.map((value) => emit({ const: value }, direction, pointer)),
      )
      const { enum: _enum, ...rest } = schema
      return Object.keys(rest).some((key) => supportedKeywords.has(key))
        ? intersect([
            enumSchema,
            emit(withEnumType(rest, schema.enum), direction, pointer),
          ])
        : enumSchema
    }

    /**
     * Composition for SDK generation.
     */
    const composition = (['allOf', 'anyOf', 'oneOf'] as const).find((key) =>
      Array.isArray(schema[key]),
    )
    if (composition) {
      /**
       * Branches for SDK generation.
       */
      const branches = (schema[composition] as unknown[]).map((branch, index) =>
        emit(branch, direction, `${pointer}/${composition}/${index}`),
      )
      delete schema[composition]
      if (!branches.length) {
        unsupported(`empty ${composition}`, pointer, direction)
        return emit(schema, direction, pointer)
      }
      let result =
        composition === 'allOf' ? intersect(branches) : union(branches)
      if (composition === 'oneOf') {
        const check =
          backend === 'zod'
            ? `value => [${branches}].filter(schema => schema.safeParse(value).success).length === 1`
            : `value => [${branches}].filter(schema => v.safeParse(schema, value).success).length === 1`
        result =
          backend === 'zod'
            ? `${result}.refine(${check}, 'Expected exactly one matching schema')`
            : call(
                'pipe',
                result,
                call('check', check, "'Expected exactly one matching schema'"),
              )
      }
      return Object.keys(schema).some((key) => supportedKeywords.has(key))
        ? intersect([result, emit(schema, direction, pointer)])
        : result
    }
    let result: string
    const type = schema.type ?? inferSchemaType(schema)
    switch (type) {
      case 'object': {
        const required = Array.isArray(schema.required) ? schema.required : []
        const propertySchemas = { ...record(schema.properties) }
        for (const name of required)
          if (typeof name === 'string' && !Object.hasOwn(propertySchemas, name))
            propertySchemas[name] = schema.additionalProperties ?? true

        /**
         * Properties for SDK generation.
         */
        const properties = Object.entries(propertySchemas)
          .filter(
            ([, value]) =>
              !(direction === 'input' && record(value).readOnly === true) &&
              !(direction === 'output' && record(value).writeOnly === true),
          )
          .map(([key, value]) => {
            const child = emit(
              value,
              direction,
              `${pointer}/properties/${pointerToken(key)}`,
            )
            return `${literal(key)}: ${required.includes(key) ? child : call('optional', child)}`
          })
        const shape = `{${properties.join(', ')}}`
        result =
          schema.additionalProperties === false
            ? call('strictObject', shape)
            : isRecord(schema.additionalProperties)
              ? backend === 'zod'
                ? `${call('object', shape)}.catchall(${emit(schema.additionalProperties, direction, `${pointer}/additionalProperties`)})`
                : call(
                    'objectWithRest',
                    shape,
                    emit(
                      schema.additionalProperties,
                      direction,
                      `${pointer}/additionalProperties`,
                    ),
                  )
              : call('looseObject', shape)
        // Valibot object schemas otherwise accept arrays with matching enumerable keys.
        if (backend === 'valibot')
          result = call(
            'pipe',
            unknown(),
            call(
              'check',
              "value => value !== null && typeof value === 'object' && !Array.isArray(value)",
            ),
            result,
          )
        for (const [key, compare] of [
          ['minProperties', '>='],
          ['maxProperties', '<='],
        ] as const)
          if (typeof schema[key] === 'number') {
            const check = `value => Object.keys(value).length ${compare} ${schema[key]}`
            result =
              backend === 'zod'
                ? `${result}.refine(${check})`
                : call('pipe', result, call('check', check))
          }
        break
      }
      case 'array':
        result = Array.isArray(schema.prefixItems)
          ? emitTupleSchema(
              backend,
              schema.prefixItems.map((position, index) =>
                emit(position, direction, `${pointer}/prefixItems/${index}`),
              ),
              // `items: false` closes the tuple; an absent `items` accepts anything.
              schema.items === false
                ? undefined
                : emit(schema.items, direction, `${pointer}/items`),
            )
          : call('array', emit(schema.items, direction, `${pointer}/items`))
        if (typeof schema.minItems === 'number')
          result = constrain(result, 'minLength', 'min', schema.minItems)
        if (typeof schema.maxItems === 'number')
          result = constrain(result, 'maxLength', 'max', schema.maxItems)
        if (schema.uniqueItems === true) {
          needsStableValue = true
          const check =
            'value => new Set(value.map(stableValue)).size === value.length'
          result =
            backend === 'zod'
              ? `${result}.refine(${check})`
              : call('pipe', result, call('check', check))
        }
        break
      case 'integer':
      case 'number':
        result = call('number')
        if (type === 'integer')
          result =
            backend === 'zod'
              ? `${result}.int()`
              : call('pipe', result, call('integer'))
        for (const [key, vName, zName] of [
          ['minimum', 'minValue', 'min'],
          ['maximum', 'maxValue', 'max'],
          ['exclusiveMinimum', 'gtValue', 'gt'],
          ['exclusiveMaximum', 'ltValue', 'lt'],
          ['multipleOf', 'multipleOf', 'multipleOf'],
        ] as const)
          if (typeof schema[key] === 'number') {
            if (
              backend === 'valibot' &&
              (key === 'exclusiveMinimum' || key === 'exclusiveMaximum')
            )
              result = call(
                'pipe',
                result,
                call(
                  'check',
                  `value => value ${key === 'exclusiveMinimum' ? '>' : '<'} ${schema[key]}`,
                ),
              )
            else result = constrain(result, vName, zName, schema[key])
          }
        break
      case 'string':
        result = call('string')
        if (typeof schema.minLength === 'number')
          result = constrain(result, 'minLength', 'min', schema.minLength)
        if (typeof schema.maxLength === 'number')
          result = constrain(result, 'maxLength', 'max', schema.maxLength)
        if (
          typeof schema.pattern === 'string' &&
          !isUnicodePattern(schema.pattern)
        )
          unsupported(
            'pattern that is not a valid ECMAScript regular expression',
            `${pointer}/pattern`,
            direction,
          )
        else if (typeof schema.pattern === 'string') {
          result =
            backend === 'zod'
              ? `${result}.regex(new RegExp(${literal(schema.pattern)}, 'u'))`
              : call(
                  'pipe',
                  result,
                  call('regex', `new RegExp(${literal(schema.pattern)}, 'u')`),
                )
        }
        if (typeof schema.format === 'string') {
          const formats: Record<string, [string, string]> = {
            email: ['email', 'email'],
            uuid: ['uuid', 'uuid'],
            uri: ['url', 'url'],
            'date-time': ['isoTimestamp', 'datetime'],
            date: ['isoDate', 'date'],
            ipv4: ['ipv4', 'ipv4'],
            ipv6: ['ipv6', 'ipv6'],
          }
          const format = formats[schema.format]
          if (format)
            result =
              backend === 'zod'
                ? intersect([
                    result,
                    schema.format === 'date'
                      ? 'z.iso.date()'
                      : schema.format === 'date-time'
                        ? 'z.iso.datetime({ offset: true })'
                        : `z.${format[1]}()`,
                  ])
                : call('pipe', result, call(format[0]))
          // OpenAPI formats are extensible annotations. Enforce formats with
          // a known runtime validator and keep custom formats as strings.
        }
        break
      case 'boolean':
        result = call('boolean')
        break
      case 'null':
        result = call('null')
        break
      case undefined:
        if (Object.keys(schema).some((key) => supportedKeywords.has(key)))
          unsupported(
            'schema whose keywords imply no single type',
            pointer,
            direction,
          )
        result = unknown()
        break
      default:
        unsupported(`type ${literal(type)}`, `${pointer}/type`, direction)
        result = unknown()
    }
    return result
  }

  /**
   * Intersect for SDK generation.
   * @param branches - Schema or type alternatives retained by the composition.
   * @returns The `string` result.
   */
  const intersect = (branches: string[]): string =>
    branches
      .slice(1)
      .reduce(
        (left, right) =>
          backend === 'zod'
            ? call('intersection', left, right)
            : call('intersect', `[${left}, ${right}]`),
        branches[0]!,
      )

  /**
   * Json schema for SDK generation.
   * @param raw - Unnormalized boundary value to narrow or transform.
   * @param direction - Request or response projection direction for schema constraints.
   * @returns The `unknown` result.
   */
  const jsonSchema = (raw: unknown, direction: Direction): unknown => {
    const defs: JsonObject = {}

    /**
     * Project for SDK generation.
     * @param value - Value examined or transformed by the declared operation.
     * @returns The `unknown` result.
     */
    const project = (value: unknown): unknown => {
      if (!isRecord(value)) return value
      const result: JsonObject = {}
      for (const [key, child] of Object.entries(value)) {
        if (key === '$ref' && typeof child === 'string') {
          const name = referenceName(child, direction)
          if (!Object.hasOwn(defs, name)) {
            defs[name] = {}
            defs[name] = project(resolvePointer(document, child))
          }
          result.$ref = `#/$defs/${name}`
        } else if (key === 'properties') {
          result.properties = Object.fromEntries(
            Object.entries(record(child))
              .filter(
                ([, property]) =>
                  !(
                    direction === 'input' && record(property).readOnly === true
                  ) &&
                  !(
                    direction === 'output' &&
                    record(property).writeOnly === true
                  ),
              )
              .map(([name, property]) => [name, project(property)]),
          )
        } else if (
          ['allOf', 'anyOf', 'oneOf', 'prefixItems'].includes(key) &&
          Array.isArray(child)
        )
          result[key] = child.map(project)
        else if (projectedSchemaKeywords.has(key)) result[key] = project(child)
        else if (supportedKeywords.has(key) && key !== 'nullable')
          result[key] = child
      }
      if (Array.isArray(result.required) && isRecord(value.properties))
        result.required = result.required.filter(
          (name) =>
            typeof name === 'string' &&
            !(
              direction === 'input' &&
              record(record(value.properties)[name]).readOnly === true
            ) &&
            !(
              direction === 'output' &&
              record(record(value.properties)[name]).writeOnly === true
            ),
        )
      if (value.nullable === true) return { anyOf: [result, { type: 'null' }] }
      return result
    }
    const schema = project(raw)
    return Object.keys(defs).length
      ? { ...record(schema), $defs: defs }
      : schema
  }
  return {
    emit,
    diagnostics,
    /**
     * Tell whether an emitted schema calls the `stableValue` helper.
     * @returns True once a `uniqueItems` or structured `const` check was emitted.
     */
    usesStableValue: () => needsStableValue,
    /**
     * Preamble for SDK generation.
     * @param stableValue - Whether to declare the `stableValue` helper; pass
     * true when another emitter writing to the same module needs it.
     * @returns The `string` result.
     */
    preamble: (stableValue: boolean = needsStableValue) =>
      `${backend === 'zod' ? "import * as z from 'zod/v4';" : "import * as v from 'valibot';\nimport { toStandardJsonSchema } from '@valibot/to-json-schema';"}${stableValue ? "\n\nconst stableValue = (value: unknown): string => JSON.stringify(value, (_key, child: unknown) => child && typeof child === 'object' && !Array.isArray(child) ? Object.fromEntries(Object.entries(child).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : child, 2);" : ''}\n`,
    /**
     * Definitions for SDK generation.
     * @returns The `string` result.
     */
    definitions: () => [...definitions.values()].join('\n\n'),
    /**
     * Source for SDK generation.
     * @returns The `string` result.
     */
    source: () =>
      `${backend === 'zod' ? "import * as z from 'zod/v4';" : "import * as v from 'valibot';\nimport { toStandardJsonSchema } from '@valibot/to-json-schema';"}${needsStableValue ? "\n\nconst stableValue = (value: unknown): string => JSON.stringify(value, (_key, child: unknown) => child && typeof child === 'object' && !Array.isArray(child) ? Object.fromEntries(Object.entries(child).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : child, 2);" : ''}\n\n${[...definitions.values()].join('\n\n')}\n`,
    /**
     * Standard for SDK generation.
     * @param expression - Compiler expression inspected or inserted by this transformation.
     * @param raw - Unnormalized boundary value to narrow or transform.
     * @param direction - Request or response projection direction for schema constraints.
     * @returns The `string` result.
     */
    standard: (
      expression: string,
      raw: unknown,
      direction: Direction = 'input',
    ) => {
      const schema = literal(jsonSchema(raw, direction))
      // The canonical contract describes refinements (oneOf, uniqueItems, strict
      // objects) that automatic adapters cannot represent. Keep the official
      // runtime validator and provide the corresponding bounded JSON Schema.
      const base =
        backend === 'zod' ? expression : `toStandardJsonSchema(${expression})`
      return `((schema) => ({ '~standard': { ...schema['~standard'], jsonSchema: { input: () => (${schema}), output: () => (${schema}) } } }))(${base})`
    },
  }
}
