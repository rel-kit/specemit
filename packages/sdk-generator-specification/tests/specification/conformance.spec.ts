/**
 * Spec for conformance tolerance: each fixture reproduces one deviation found
 * in a widely used public contract. Deviations that do not stop generation
 * load with an `info` repair or a `warning` that names the failed rule and its
 * pointer; a document without its required skeleton is still rejected with
 * the rule that failed.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { at, canonicalizeFixture, withCode } from './fixture-harness'

it.effect('rewrites $recursiveAnchor/$recursiveRef to a plain $ref', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(
      'recursive-anchor-schema.json',
    )
    const filter = at(document, 'components', 'schemas', 'CompoundFilter')
    expect(filter.$recursiveAnchor).toBeUndefined()
    expect(at(filter, 'properties', 'filters', 'items').oneOf).toEqual([
      { type: 'string' },
      { $ref: '#/components/schemas/CompoundFilter' },
    ])
    expect(withCode(diagnostics, 'OPENAPI_RECURSIVE_REF_REWRITTEN')).toEqual([
      expect.objectContaining({
        severity: 'info',
        pointer:
          '/components/schemas/CompoundFilter/properties/filters/items/oneOf/1',
      }),
    ])
    expect(withCode(diagnostics, 'OPENAPI_CONFORMANCE_WARNING')).toEqual([])
  }),
)

it.effect('removes a nested $schema and warns about a 3.0 rule violation', () =>
  Effect.gen(function* () {
    const { operations, diagnostics } = yield* canonicalizeFixture(
      'nested-schema-dialect.json',
    )
    expect(operations[0]?.parameters.map((item) => item.schema)).toEqual([
      { type: 'integer' },
      { const: 'running' },
    ])
    expect(withCode(diagnostics, 'OPENAPI_SCHEMA_DIALECT_IGNORED')).toEqual([
      expect.objectContaining({
        severity: 'info',
        dropped: true,
        pointer: '/paths/~1daemons/get/parameters/0/schema',
      }),
    ])
    expect(withCode(diagnostics, 'OPENAPI_CONFORMANCE_WARNING')).toEqual([
      {
        code: 'OPENAPI_CONFORMANCE_WARNING',
        severity: 'warning',
        phase: 'validate',
        message:
          'OpenAPI 3.0 rule failed: Property const is not expected to be here. Generation continues.',
        pointer: '/paths/~1daemons/get/parameters/1/schema',
      },
    ])
  }),
)

it.effect('drops Swagger 2.0 operation-level schemes, produces, consumes', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(
      'swagger-operation-transport-fields.json',
    )
    const operation = at(document, 'paths', '/version', 'get')
    expect(Object.keys(operation).sort()).toEqual(['operationId', 'responses'])
    expect(Object.keys(at(operation, 'responses', '200', 'content'))).toEqual([
      'application/json',
    ])
    expect(withCode(diagnostics, 'SWAGGER_OPERATION_FIELDS_DROPPED')).toEqual([
      expect.objectContaining({
        severity: 'info',
        pointer: '/paths/~1version/get',
      }),
    ])
    expect(withCode(diagnostics, 'OPENAPI_CONFORMANCE_WARNING')).toEqual([])
  }),
)

it.effect(
  'keeps the example of a parameter whose component key is schema',
  () =>
    Effect.gen(function* () {
      const { document, operations, diagnostics } = yield* canonicalizeFixture(
        'parameter-component-named-schema.json',
      )
      const parameter = at(document, 'components', 'parameters', 'schema')
      expect(parameter.example).toBe('defaultdb')
      expect(parameter.examples).toBeUndefined()
      expect(operations[0]?.parameters[0]?.name).toBe('schema')
      expect(
        withCode(diagnostics, 'OPENAPI_PARAMETER_EXAMPLE_RESTORED'),
      ).toEqual([
        expect.objectContaining({
          severity: 'info',
          pointer: '/components/parameters/schema',
        }),
      ])
      expect(withCode(diagnostics, 'OPENAPI_CONFORMANCE_WARNING')).toEqual([])
    }),
)

it.effect('warns about allowReserved on a path parameter and continues', () =>
  Effect.gen(function* () {
    const { operations, diagnostics } = yield* canonicalizeFixture(
      'path-parameter-allow-reserved.json',
    )
    expect(operations.map((operation) => operation.key)).toEqual(['getObject'])
    expect(withCode(diagnostics, 'OPENAPI_CONFORMANCE_WARNING')).toEqual([
      expect.objectContaining({
        severity: 'warning',
        message:
          'OpenAPI 3.1 rule failed: Property allowReserved is not expected to be here. Generation continues.',
        pointer: '/paths/~1objects~1{object_key}/get/parameters/0',
      }),
    ])
  }),
)

it.effect('rejects a document without info, naming the failed rule', () =>
  Effect.gen(function* () {
    const failure = yield* Effect.flip(canonicalizeFixture('missing-info.json'))
    expect(failure.code).toBe('INVALID_OPENAPI_DOCUMENT')
    expect(failure.diagnostics).toEqual([
      {
        code: 'INVALID_OPENAPI_DOCUMENT',
        phase: 'validate',
        severity: 'error',
        message:
          "Document does not conform to OpenAPI 3.1: must have required property 'info'.",
        pointer: '',
      },
    ])
  }),
)
