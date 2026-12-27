/**
 * Behavioural spec for `convertJsonSchema`: the Zod and TypeScript output is
 * exactly what the two converters produce with the options the docs route has
 * always used, and a schema the TypeScript converter cannot resolve fails with
 * `JsonSchemaConversionError` naming the `typescript` target.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { compile } from 'json-schema-to-typescript'
import { jsonSchemaToZod } from 'json-schema-to-zod'
import { convertJsonSchema } from '../../src/json-schema-conversion'

/**
 * The schema the existing `/format-schema` route test posts. The direct
 * converter calls below assert it to each library's schema type, as the
 * implementation does, because a plain object literal widens `type` to string.
 */
const nameSchema = {
  properties: { name: { type: 'string' } },
  required: ['name'],
  type: 'object',
}

describe('convertJsonSchema', () => {
  it.effect(
    'returns the route-compatible Zod module and TypeScript declaration',
    () =>
      Effect.gen(function* () {
        const { ts, zod } = yield* convertJsonSchema(nameSchema)
        expect(zod).toContain('z.object')
        expect(ts).toContain('export interface Schema')
        expect(ts).toContain('name: string')
      }),
  )

  it.effect(
    'matches the converters called with the original route options',
    () =>
      Effect.gen(function* () {
        const result = yield* convertJsonSchema(nameSchema)
        const expectedTs = yield* Effect.promise(() =>
          compile(nameSchema as Parameters<typeof compile>[0], 'Schema', {
            bannerComment: '',
          }),
        )
        expect(result).toEqual({
          ts: expectedTs,
          zod: jsonSchemaToZod(
            nameSchema as Parameters<typeof jsonSchemaToZod>[0],
            {
              module: 'esm',
              name: 'Schema',
            },
          ),
        })
      }),
  )

  it.effect(
    'fails with JsonSchemaConversionError when a converter rejects',
    () =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(
          convertJsonSchema({ $ref: '#/definitions/Missing' }),
        )
        expect(error._tag).toBe('JsonSchemaConversionError')
        expect(error.target).toBe('typescript')
        expect(error.cause).toBeInstanceOf(Error)
      }),
  )
})
