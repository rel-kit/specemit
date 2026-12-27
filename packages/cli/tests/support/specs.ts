/**
 * Small OpenAPI documents the target specs derive on the fly, so no extra
 * fixture file is needed: the petstore v3 fixture with one added operation
 * (for `postman sync`) and a synthetic document with many read operations
 * (for `mcp --allow-large`). Both return JSON text ready to write to a file.
 */
import * as Effect from 'effect/Effect'
import * as Schema from 'effect/Schema'
import { fixture, readText } from './harness'

/** A JSON object. */
const JsonObject = Schema.fromJsonString(
  Schema.Record(Schema.String, Schema.Json),
)

/**
 * The petstore v3 fixture with `GET /ping` added.
 * @returns A lazy read of the fixture; the JSON text of the extended document.
 */
export const petstoreWithPing = Effect.gen(function* () {
  const text = yield* readText(fixture('petstore-v3.json'))
  const document = yield* Schema.decodeUnknownEffect(JsonObject)(text)
  const paths = document.paths
  return JSON.stringify({
    ...document,
    paths: {
      ...(typeof paths === 'object' && paths !== null && !Array.isArray(paths)
        ? paths
        : {}),
      '/ping': {
        get: {
          operationId: 'ping',
          tags: ['pet'],
          summary: 'Health check',
          responses: { '200': { description: 'pong' } },
        },
      },
    },
  })
})

/**
 * A document with `count` read operations.
 * @param count - Number of `GET /items/{n}` operations.
 * @returns The JSON text.
 */
export const manyOperations = (count: number): string =>
  JSON.stringify({
    openapi: '3.1.0',
    info: { title: 'Many', version: '1.0.0' },
    paths: Object.fromEntries(
      Array.from({ length: count }, (_, index) => [
        `/items/${index}`,
        {
          get: {
            operationId: `getItem${index}`,
            responses: { '200': { description: 'ok' } },
          },
        },
      ]),
    ),
  })
