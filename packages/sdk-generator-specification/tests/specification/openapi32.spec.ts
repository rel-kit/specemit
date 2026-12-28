/**
 * Spec for OpenAPI 3.2 input: a 3.2 document is accepted, keeps its declared
 * version as `sourceVersion`, is lowered to the canonical 3.1 dialect, and
 * every 3.2-only construct that was removed is named by a diagnostic. An
 * unknown future version is still rejected.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { canonicalizeSpecification } from '../../src/index'
import { at, canonicalizeFixture, withCode } from './fixture-harness'

it.effect('lowers an OpenAPI 3.2 document to the canonical 3.1 dialect', () =>
  Effect.gen(function* () {
    const canonical = yield* canonicalizeFixture(
      'openapi-3.2-only-constructs.yaml',
    )
    expect(canonical.sourceVersion).toBe('3.2.0')
    expect(canonical.sourceFormat).toBe('openapi-yaml')
    expect(canonical.document.openapi).toBe('3.1.1')
    expect(canonical.operations.map((operation) => operation.key)).toEqual([
      'listPayments',
    ])
    expect(canonical.schemaCount).toBe(1)
  }),
)

it.effect('removes and reports the 3.2-only constructs', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(
      'openapi-3.2-only-constructs.yaml',
    )
    const pathItem = at(document, 'paths', '/payments')
    expect(Object.keys(pathItem)).toEqual(['get'])
    expect(document.$self).toBeUndefined()
    expect(document.tags).toEqual([{ name: 'payments' }, { name: 'refunds' }])
    expect(
      at(pathItem, 'get', 'responses', '200', 'content', 'application/jsonl'),
    ).toEqual({})
    expect(
      diagnostics
        .filter((diagnostic) => diagnostic.code.startsWith('OPENAPI_32_'))
        .map(({ code, severity, pointer }) => [code, severity, pointer]),
    ).toEqual([
      ['OPENAPI_32_NORMALIZED', 'info', '/openapi'],
      ['OPENAPI_32_OPERATION_DROPPED', 'warning', '/paths/~1payments'],
      ['OPENAPI_32_METADATA_DROPPED', 'info', '/$self'],
      [
        'OPENAPI_32_ITEM_SCHEMA_DROPPED',
        'warning',
        '/paths/~1payments/get/responses/200/content/application~1jsonl',
      ],
    ])
    expect(withCode(diagnostics, 'OPENAPI_CONFORMANCE_WARNING')).toEqual([])
  }),
)

it.effect('still rejects a version newer than OpenAPI 3.2', () =>
  Effect.gen(function* () {
    const failure = yield* Effect.flip(
      canonicalizeSpecification({
        content: JSON.stringify({
          openapi: '4.0.0',
          info: { title: 'Future', version: '1' },
          paths: {},
        }),
      }),
    )
    expect(failure.code).toBe('UNSUPPORTED_SPECIFICATION_VERSION')
    expect(failure.status).toBe(422)
  }),
)
