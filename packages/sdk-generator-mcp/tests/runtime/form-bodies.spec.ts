/**
 * Spec for the form bodies the served runtime sends (issue 61). A nested
 * object in a form-urlencoded body used to be flattened to its member names,
 * losing the parent key, and a `null` multipart field arrived as the text
 * `null`. The runtime now writes a nested member in bracket notation, the way
 * the SDK transport does, and sends nothing for `null` or `undefined`.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  executeMcpOperationEffect,
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from '../../src/generator/artifact-workflows/mcp-runtime'

/** Runtime definition with a fixed base URL and no credentials. */
const definition = mcpRuntimeDefinitionSchema.parse({
  schemaVersion: 1,
  name: 'form-bodies-fixture',
  source: { rawSha256: 'a'.repeat(64), canonicalSha256: 'b'.repeat(64) },
  timeoutMs: 1000,
  fixedBaseUrl: 'https://fixture.invalid',
  authentication: [],
  serverEnvironment: {},
  components: {},
  tools: [],
})

/**
 * Build a POST operation whose body uses one media type.
 * @param bodyMediaType - Media type the runtime serializes the body as.
 * @returns The parsed runtime operation; `cover` is its only file field.
 */
const operationFor = (bodyMediaType: string) =>
  mcpRuntimeOperationSchema.parse({
    id: 'createCustomer',
    method: 'POST',
    path: '/customers',
    parameters: [],
    servers: [],
    security: [],
    bodyMediaType,
    binaryFields: ['cover'],
  })

/**
 * Execute the operation once and hand back the body the transport received.
 * @param bodyMediaType - Media type of the request body.
 * @param body - Tool `body` argument.
 * @returns A lazy run yielding the serialized body; fails with `McpOperationError`.
 */
const sentBody = (bodyMediaType: string, body: object) =>
  Effect.gen(function* () {
    const bodies: Array<RequestInit['body']> = []
    yield* executeMcpOperationEffect(
      definition,
      operationFor(bodyMediaType),
      { body },
      undefined,
      {
        env: {},
        fetch: (_input, init) => {
          bodies.push(init?.body)
          return Promise.resolve(Response.json({ ok: true }))
        },
      },
    )
    return bodies[0]
  })

it.effect('keeps the parent key of a nested form-urlencoded member', () =>
  Effect.gen(function* () {
    const body = yield* sentBody('application/x-www-form-urlencoded', {
      name: 'Ada',
      address: { city: 'Riyadh', geo: { lat: 24.7 } },
      tags: ['a', 'b'],
      items: [{ sku: 'x1' }],
      nickname: null,
    })
    expect(body).toBeInstanceOf(URLSearchParams)
    expect(body instanceof URLSearchParams && [...body.entries()]).toEqual([
      ['name', 'Ada'],
      ['address[city]', 'Riyadh'],
      ['address[geo][lat]', '24.7'],
      ['tags', 'a'],
      ['tags', 'b'],
      ['items[sku]', 'x1'],
    ])
  }),
)

it.effect('sends no multipart part for a null or undefined field', () =>
  Effect.gen(function* () {
    const body = yield* sentBody('multipart/form-data', {
      title: 'Scan',
      cover: null,
      note: null,
      pages: [null, 'p2'],
      caption: undefined,
    })
    expect(body).toBeInstanceOf(FormData)
    expect(body instanceof FormData && [...body.entries()]).toEqual([
      ['title', 'Scan'],
      ['pages', 'p2'],
    ])
  }),
)
