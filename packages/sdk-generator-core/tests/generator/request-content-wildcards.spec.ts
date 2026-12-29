/**
 * Unit cases for which media type a request body is sent as when the
 * contract lists a wildcard (issue 59 follow-up), run against
 * `getRequestContent` directly. Only the any-type wildcard listed alone may
 * turn into `application/json`, and only for an object, an array or a union
 * of those: a concrete type listed beside it wins, a partial range such as
 * `multipart/*` or `application/*` is kept as written, and a string or a
 * union with a scalar member stays raw content under the wildcard.
 */
import { expect, it } from '@effect/vitest'
import type { OpenApi } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApi'
import type { OpenApiSchema } from '@specemit/sdk-generator-shared/openapi/v3/interfaces/OpenApiSchema'
import { getRequestContent } from '../../src/openapi/v3/parser/getRequestContent'

/** An object schema, a string schema and a reference to a named object. */
const objectSchema: OpenApiSchema = { type: 'object', properties: {} }
const stringSchema: OpenApiSchema = { type: 'string' }
const podReference: OpenApiSchema = { $ref: '#/components/schemas/Pod' }

/** Document the references resolve in. */
const openApi: OpenApi = {
  openapi: '3.0.3',
  info: { title: 'Wildcard bodies', version: '1' },
  paths: {},
  components: { schemas: { Pod: objectSchema } },
}

/**
 * Choose the media type of a body that lists the given types.
 * @param schemas - Schema of each listed media type, in declared order.
 * @returns The media type `getRequestContent` sends the body as.
 */
const sentAs = (schemas: Record<string, OpenApiSchema>) =>
  getRequestContent(
    openApi,
    Object.fromEntries(
      Object.entries(schemas).map(([type, schema]) => [type, { schema }]),
    ),
  )?.mediaType

it('sends a structured body under the lone any-type wildcard as JSON', () => {
  expect(sentAs({ '*/*': objectSchema })).toBe('application/json')
  expect(sentAs({ '*/*': { type: 'array', items: stringSchema } })).toBe(
    'application/json',
  )
  expect(sentAs({ '*/*': podReference, '*/*; q=0.5': podReference })).toBe(
    'application/json',
  )
})

it('prefers a concrete type listed beside the wildcard', () => {
  expect(sentAs({ '*/*': objectSchema, 'application/xml': objectSchema })).toBe(
    'application/xml',
  )
  expect(sentAs({ 'text/csv': stringSchema, '*/*': objectSchema })).toBe(
    'text/csv',
  )
})

it('keeps a partial range as written', () => {
  expect(sentAs({ 'multipart/*': objectSchema })).toBe('multipart/*')
  expect(sentAs({ 'application/*': objectSchema })).toBe('application/*')
  expect(sentAs({ '*/*': objectSchema, 'application/*': objectSchema })).toBe(
    'application/*',
  )
})

it('sends a union of structured members under the wildcard as JSON', () => {
  expect(sentAs({ '*/*': { oneOf: [podReference, objectSchema] } })).toBe(
    'application/json',
  )
  expect(
    sentAs({ '*/*': { anyOf: [{ type: 'array', items: {} }, podReference] } }),
  ).toBe('application/json')
})

it('keeps a scalar or mixed union under the wildcard as declared', () => {
  expect(sentAs({ '*/*': stringSchema })).toBe('*/*')
  expect(sentAs({ '*/*': { oneOf: [podReference, stringSchema] } })).toBe('*/*')
  expect(sentAs({ '*/*': { oneOf: [] } })).toBe('*/*')
})
