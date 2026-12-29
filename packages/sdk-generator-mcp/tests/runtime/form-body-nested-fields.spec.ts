/**
 * Specs for form-urlencoded bodies with object-valued fields (issue 66).
 * Such an operation used to be left out of the MCP server
 * (`MCP_BODY_SHAPE_UNSUPPORTED`) although the SDK sends it and the served
 * runtime can encode it. Stripe writes nearly every create and update call
 * this way.
 *
 * The core fixture `form-body-nested-fields.json` declares a nested object
 * without an encoding, a `deepObject` object, an exploded `form` object, an
 * array of scalars, an array of objects without an encoding and a
 * `deepObject` array of objects. It has to become a tool whose input schema
 * describes the nested members, and one input sent through the generated
 * SDK's transport and through the generated tool has to give the same body
 * string. A file inside a form-urlencoded body is still skipped, with a
 * message that says so.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  recordingSdk,
  withRuntimeSdk,
  type CustomersSdk,
} from '../../../sdk-generator-core/tests/generator/runtime-harness'
import { bodyShapeProblem } from '../../src/generator/artifact-workflows/mcp-body-shape'
import { executeMcpOperationEffect } from '../../src/generator/artifact-workflows/mcp-runtime'
import { generateFixture } from '../generation/harness'

/** Core fixture the SDK and the MCP server are both generated from. */
const fixture = 'form-body-nested-fields.json'

/** The same fixture, as the MCP harness reaches it from its own fixture folder. */
const fromMcpFixtures = `../../../sdk-generator-core/tests/fixtures/openapi/${fixture}`

const formMediaType = 'application/x-www-form-urlencoded'

/** One body that exercises every field shape of the fixture. */
const body = {
  email: 'a@b.co',
  shipping: { name: 'Ali', address: { city: 'Riyadh', zip: '12211' } },
  metadata: { order: '42', source: 'web' },
  address: { city: 'Jeddah', zip: '21411' },
  labels: ['x', 'y'],
  items: [
    { price: 'p_1', quantity: 2 },
    { price: 'p_2', quantity: 1 },
  ],
  lines: [
    { price: 'p_3', quantity: 4 },
    { price: 'p_4', quantity: 5 },
  ],
}

/** What both transports must send for `body`, percent-decoded. */
const expected = [
  'email=a@b.co',
  'shipping[name]=Ali&shipping[address][city]=Riyadh&shipping[address][zip]=12211',
  'metadata[order]=42&metadata[source]=web',
  'city=Jeddah&zip=21411',
  'labels=x&labels=y',
  'items[price]=p_1&items[quantity]=2&items[price]=p_2&items[quantity]=1',
  'lines[0][price]=p_3&lines[0][quantity]=4&lines[1][price]=p_4&lines[1][quantity]=5',
].join('&')

/**
 * Call a generated tool once and hand back the body text the transport got.
 * @param generated - Result of generating the fixture's MCP server.
 * @param input - Tool `body` argument.
 * @returns A lazy run yielding the serialized body; it dies when the fixture produced no tool or the call fails, both defects of the test setup.
 */
const sentByTool = (
  generated: Effect.Success<ReturnType<typeof generateFixture>>,
  input: object,
) =>
  Effect.gen(function* () {
    const [tool] = generated.runtimeDefinition.tools
    if (tool === undefined)
      return yield* Effect.die(new Error('The fixture produced no tool.'))
    const bodies: string[] = []
    yield* executeMcpOperationEffect(
      generated.runtimeDefinition,
      tool.operation,
      { body: input },
      undefined,
      {
        env: { SPECEMIT_API_BASE_URL: 'https://fixture.invalid' },
        fetch: (_input, init) => {
          bodies.push(String(init?.body))
          return Promise.resolve(new Response(null, { status: 204 }))
        },
      },
    ).pipe(Effect.orDie)
    return bodies[0] ?? ''
  })

it.live(
  'offers a form body with nested fields as a tool that describes them',
  () =>
    Effect.gen(function* () {
      const generated = yield* generateFixture(fromMcpFixtures)
      const [tool] = generated.runtimeDefinition.tools
      expect(tool?.name).toBe('createCustomer')
      expect(generated.diagnostics.map(({ code }) => code)).not.toContain(
        'MCP_BODY_SHAPE_UNSUPPORTED',
      )
      expect(tool?.operation.bodyMediaType).toBe(formMediaType)
      const input = JSON.stringify(tool?.inputSchema)
      expect(input).toContain('"shipping"')
      expect(input).toContain('"address"')
      expect(input).toContain('"city"')
      expect(input).toContain('"quantity"')
    }),
  60_000,
)

it.live(
  'sends the same nested form body as the SDK method',
  () =>
    withRuntimeSdk<CustomersSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const { sdk, requests } = recordingSdk(
          module,
          () => new Response(null, { status: 204 }),
        )
        yield* Effect.promise(() => sdk.customers.createCustomer({ body }))
        const generated = yield* generateFixture(fromMcpFixtures).pipe(
          Effect.orDie,
        )
        const fromMcp = yield* sentByTool(generated, body)
        expect(fromMcp).toBe(String(requests[0]?.body))
        expect(decodeURIComponent(fromMcp)).toBe(expected)
      }),
    ),
  120_000,
)

it('still refuses the form bodies the runtime cannot send', () => {
  const file = { type: 'string', format: 'binary' }
  const nested = { type: 'object', properties: { doc: file } }
  const withField = (field: object) => ({
    type: 'object',
    properties: { field },
  })
  expect(bodyShapeProblem({}, withField(nested), formMediaType)).toBe(
    'A form-urlencoded body cannot carry a file (format: binary); only multipart/form-data can.',
  )
  expect(
    bodyShapeProblem({}, withField(nested), 'multipart/form-data'),
  ).toContain('a file inside a nested object')
  expect(bodyShapeProblem({}, { type: 'string' }, formMediaType)).toContain(
    'must be one plain object',
  )
  expect(
    bodyShapeProblem({}, withField(file), 'multipart/form-data'),
  ).toBeUndefined()
  expect(
    bodyShapeProblem({}, withField({ type: 'object' }), formMediaType),
  ).toBeUndefined()
})
