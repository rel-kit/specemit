/**
 * Spec for an inline Swagger 2.0 body parameter that consumes only wildcards
 * (issue 59). Kubernetes declares 241 PUT and POST operations this way; the
 * upgrader copied the any-type range onto the request body, so the SDK sent
 * an object as binary under a wildcard `Content-Type`.
 *
 * The fixture has an object body and an array body, which must become
 * `application/json`, and bodies that must stay as declared: a binary
 * string, a body without a schema, an object that names a concrete type, an
 * object under a partial range (`multipart/*`, `application/*`) and an
 * object whose list mixes the wildcard with a concrete type.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { at, canonicalizeFixture } from './fixture-harness'

/** Fixture with structured and raw inline bodies under the any-type range. */
const fixture = 'swagger-inline-body-wildcard-consumes.json'

it.effect('declares an object or array body under wildcards as JSON', () =>
  Effect.gen(function* () {
    const { document } = yield* canonicalizeFixture(fixture)
    const pods = at(document, 'paths', '/pods/{name}')
    const replace = at(pods, 'put', 'requestBody')
    expect(Object.keys(at(replace, 'content'))).toEqual(['application/json'])
    expect(at(replace, 'content', 'application/json').schema).toEqual({
      $ref: '#/components/schemas/Pod',
    })
    expect(replace.required).toBe(true)
    const create = at(pods, 'post', 'requestBody', 'content')
    expect(Object.keys(create)).toEqual(['application/json'])
    expect(at(create, 'application/json', 'schema').type).toBe('array')
  }),
)

it.effect('leaves raw bodies and concrete media types as declared', () =>
  Effect.gen(function* () {
    const { document } = yield* canonicalizeFixture(fixture)
    const log = at(document, 'paths', '/pods/{name}/log')
    expect(Object.keys(at(log, 'put', 'requestBody', 'content'))).toEqual([
      '*/*',
    ])
    expect(Object.keys(at(log, 'post', 'requestBody', 'content'))).toEqual([
      '*/*',
    ])
    expect(Object.keys(at(log, 'patch', 'requestBody', 'content'))).toEqual([
      'application/xml',
    ])
  }),
)

it.effect('leaves partial ranges and mixed lists as declared', () =>
  Effect.gen(function* () {
    const { document } = yield* canonicalizeFixture(fixture)
    const parts = at(document, 'paths', '/pods/{name}/parts')
    expect(Object.keys(at(parts, 'put', 'requestBody', 'content'))).toEqual([
      'multipart/*',
    ])
    expect(Object.keys(at(parts, 'post', 'requestBody', 'content'))).toEqual([
      'application/*',
    ])
    expect(Object.keys(at(parts, 'patch', 'requestBody', 'content'))).toEqual([
      '*/*',
      'application/xml',
    ])
  }),
)
