/**
 * Specs for form-urlencoded bodies with a declared `encoding` (issue 61
 * follow-up). The served runtime has to put the same bytes on the wire as
 * the SDK method generated from the same contract.
 *
 * Parity: the core fixture `form-body-declared-encoding.json` declares an
 * exploded `form` object, a `deepObject` holding an array, a `deepObject`
 * array, a non-exploded array, a pipe-delimited object and two fields
 * without an encoding. One input is sent through the generated SDK's
 * transport and through the MCP runtime, whose operation carries the
 * encodings `declaredBodyEncoding` reads from that fixture, and the two body
 * strings are compared.
 *
 * Generation: an operation whose form body declares an encoding used to be
 * left out of the MCP server. `form-array-fields-declared-encoding.json` has
 * to become a tool that follows them. (An object-valued form field is still
 * not offered as a tool, by the existing body-shape rule.)
 */
import { readFileSync } from 'node:fs'
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  withRuntimeSdk,
  type CustomersSdk,
} from '../../../sdk-generator-core/tests/generator/runtime-harness'
import { declaredBodyEncoding } from '../../src/generator/artifact-workflows/mcp-body-encoding'
import {
  executeMcpOperationEffect,
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from '../../src/generator/artifact-workflows/mcp-runtime'
import { generateFixture } from '../generation/harness'

/** Core fixture the SDK is generated from. */
const fixture = 'form-body-declared-encoding.json'

const formMediaType = 'application/x-www-form-urlencoded'

/** One body that exercises every declared encoding of the core fixture. */
const body = {
  email: 'a@b.co',
  address: { city: 'Riyadh', zip: '12211' },
  filter: { tags: ['new', 'vip'], status: 'open' },
  expand: ['sources', 'tax'],
  scopes: ['read', 'write'],
  range: { from: 1, to: 9 },
  labels: ['x', 'y'],
  shipping: { name: 'Ali' },
}

/** What both transports must send for `body`, percent-decoded. */
const expected = [
  'email=a@b.co',
  'city=Riyadh&zip=12211',
  'filter[tags][0]=new&filter[tags][1]=vip&filter[status]=open',
  'expand[0]=sources&expand[1]=tax',
  'scopes=read,write',
  'range=from|1|to|9',
  'labels=x&labels=y',
  'shipping[name]=Ali',
].join('&')

/** Runtime definition with a fixed base URL and no credentials. */
const definition = mcpRuntimeDefinitionSchema.parse({
  schemaVersion: 1,
  name: 'form-body-encoding-fixture',
  source: { rawSha256: 'a'.repeat(64), canonicalSha256: 'b'.repeat(64) },
  timeoutMs: 1000,
  fixedBaseUrl: 'https://fixture.invalid',
  authentication: [],
  serverEnvironment: {},
  components: {},
  tools: [],
})

/** Core fixture file, read for its `encoding` object. */
const fixtureUrl = new URL(
  `../../../sdk-generator-core/tests/fixtures/openapi/${fixture}`,
  import.meta.url,
)

/**
 * Build the runtime operation of the core fixture's form body.
 * @returns The parsed operation, with the encodings read from the fixture file.
 */
const fixtureOperation = () => {
  const contract = JSON.parse(readFileSync(fixtureUrl, 'utf8'))
  const media = contract.paths['/customers'].post.requestBody.content
  return mcpRuntimeOperationSchema.parse({
    id: 'createCustomer',
    method: 'POST',
    path: '/customers',
    parameters: [],
    servers: [],
    security: [],
    bodyMediaType: formMediaType,
    bodyEncoding: declaredBodyEncoding(
      formMediaType,
      media[formMediaType].encoding,
    ),
  })
}

/**
 * Execute an operation once and hand back the body text the transport got.
 * @param runtime - Runtime definition the operation belongs to.
 * @param operation - Operation to execute.
 * @param input - Tool `body` argument.
 * @returns A lazy run yielding the serialized body; fails with `McpOperationError`.
 */
const sentBody = (
  runtime: Parameters<typeof executeMcpOperationEffect>[0],
  operation: Parameters<typeof executeMcpOperationEffect>[1],
  input: object,
) =>
  Effect.gen(function* () {
    const bodies: string[] = []
    yield* executeMcpOperationEffect(
      runtime,
      operation,
      { body: input },
      undefined,
      {
        env: { SPECEMIT_API_BASE_URL: 'https://fixture.invalid' },
        fetch: (_input, init) => {
          bodies.push(String(init?.body))
          return Promise.resolve(new Response(null, { status: 204 }))
        },
      },
    )
    return bodies[0] ?? ''
  })

it.live(
  'sends the same form body as the SDK method',
  () =>
    withRuntimeSdk<CustomersSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(
          module,
          () => new Response(null, { status: 204 }),
        )
        yield* Effect.promise(() => sdk.customers.createCustomer({ body }))
        const fromMcp = yield* sentBody(
          definition,
          fixtureOperation(),
          body,
        ).pipe(Effect.orDie)
        expect(fromMcp).toBe(String(requests[0]?.body))
        expect(decodeURIComponent(fromMcp)).toBe(expected)
      }),
    ),
  120_000,
)

it.effect('keeps the default form for a field without an encoding', () =>
  Effect.gen(function* () {
    const operation = mcpRuntimeOperationSchema.parse({
      ...fixtureOperation(),
      bodyEncoding: undefined,
    })
    const sent = yield* sentBody(definition, operation, {
      address: { city: 'Riyadh' },
      expand: ['a', 'b'],
    })
    expect(decodeURIComponent(sent)).toBe(
      'address[city]=Riyadh&expand=a&expand=b',
    )
  }),
)

it.live(
  'generates a tool that follows the encoding its form body declares',
  () =>
    Effect.gen(function* () {
      const { runtimeDefinition } = yield* generateFixture(
        'form-array-fields-declared-encoding.json',
      )
      const [tool] = runtimeDefinition.tools
      expect(tool?.name).toBe('createCustomer')
      expect(tool?.operation.bodyEncoding).toEqual({
        expand: { style: 'deepObject', explode: false },
        scopes: { style: 'form', explode: false },
        sort: { style: 'pipeDelimited', explode: false },
      })
      // Invariant: the name assertion above proved the one tool exists.
      const sent = yield* sentBody(runtimeDefinition, tool!.operation, {
        email: 'a@b.co',
        expand: ['sources', 'tax'],
        scopes: ['read', 'write'],
        sort: ['name', 'age'],
        labels: ['x', 'y'],
      })
      expect(decodeURIComponent(sent)).toBe(
        'email=a@b.co&expand[0]=sources&expand[1]=tax&scopes=read,write&sort=name|age&labels=x&labels=y',
      )
    }),
  60_000,
)
