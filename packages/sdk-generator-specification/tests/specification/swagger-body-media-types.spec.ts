/**
 * Spec for the media types of a shared Swagger 2.0 body parameter (issue #46).
 * The upgrader turns `#/parameters/body` into one `components.requestBodies`
 * entry that lists `application/json` only, so every operation that used it
 * lost its own `consumes` (each Kubernetes PATCH lost five patch media types).
 *
 * The fixture shares one body parameter between a PATCH that consumes two
 * patch types, a PUT that declares none and a DELETE that consumes only the
 * any-type wildcard, and a second one between two operations that agree on
 * `text/plain`. Canonicalization must give each operation its own media
 * types: inline when the users disagree, through the shared component when
 * they agree. A second fixture declares an empty document-level `consumes`,
 * which must not cost the shared body its schema.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { at, canonicalizeFixture, withCode } from './fixture-harness'

/** Fixture with one disputed and one agreed shared body parameter. */
const fixture = 'swagger-shared-body-different-consumes.json'

it.effect('writes the body into each operation when consumes differ', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(fixture)
    const pathItem = at(document, 'paths', '/configmaps/{name}')
    const patch = at(pathItem, 'patch', 'requestBody')
    expect(Object.keys(at(patch, 'content'))).toEqual([
      'application/merge-patch+json',
      'application/json-patch+json',
    ])
    expect(at(patch, 'content', 'application/merge-patch+json').schema).toEqual(
      { $ref: '#/components/schemas/Patch' },
    )
    expect(patch.required).toBe(true)
    expect(Object.keys(at(pathItem, 'put', 'requestBody', 'content'))).toEqual([
      'application/json',
    ])
    // A wildcard-only `consumes` names no type to send.
    expect(
      Object.keys(at(pathItem, 'delete', 'requestBody', 'content')),
    ).toEqual(['application/json'])
    expect(at(document, 'components', 'requestBodies').body).toBeUndefined()
    expect(withCode(diagnostics, 'SWAGGER_BODY_PARAMETER_INLINED')).toEqual([
      expect.objectContaining({
        severity: 'info',
        pointer: '/paths/~1configmaps~1{name}/put',
        message: expect.stringContaining('3 occurrences'),
      }),
    ])
  }),
)

it.effect('keeps one component when every user consumes the same types', () =>
  Effect.gen(function* () {
    const { document, diagnostics } = yield* canonicalizeFixture(fixture)
    const reference = { $ref: '#/components/requestBodies/label' }
    expect(at(document, 'paths', '/labels', 'post').requestBody).toEqual(
      reference,
    )
    expect(at(document, 'paths', '/labels', 'put').requestBody).toEqual(
      reference,
    )
    const shared = at(document, 'components', 'requestBodies', 'label')
    expect(Object.keys(at(shared, 'content'))).toEqual(['text/plain'])
    expect(
      withCode(diagnostics, 'SWAGGER_BODY_PARAMETER_REFERENCE_MOVED'),
    ).toEqual([
      expect.objectContaining({
        message: expect.stringContaining('5 occurrences'),
      }),
    ])
  }),
)

it.effect('keeps the body schema when the document consumes nothing', () =>
  Effect.gen(function* () {
    const { document } = yield* canonicalizeFixture(
      'swagger-shared-body-empty-consumes.json',
    )
    const pathItem = at(document, 'paths', '/configmaps/{name}')
    // PUT declares nothing, so it falls back to `application/json`.
    expect(
      at(
        pathItem,
        'put',
        'requestBody',
        'content',
        'application/json',
        'schema',
      ),
    ).toMatchObject({ properties: { data: { type: 'object' } } })
    // PATCH names its own type and gets an inline copy with the same schema.
    expect(
      at(
        pathItem,
        'patch',
        'requestBody',
        'content',
        'application/merge-patch+json',
        'schema',
      ),
    ).toMatchObject({ properties: { data: { type: 'object' } } })
  }),
)
