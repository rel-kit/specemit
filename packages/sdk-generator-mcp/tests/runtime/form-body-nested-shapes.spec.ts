/**
 * Specs for the harder field shapes of a form-urlencoded body (issue 66):
 * nested arrays, an array inside an object, `oneOf` and `anyOf` fields, a
 * map (`additionalProperties`), a nullable object and a recursive schema.
 * The core fixture `form-body-nested-shapes.json` declares one field per
 * shape. For each shape one input goes through the generated SDK's
 * transport and through the generated MCP tool, and both must put the same
 * body string on the wire. The tool's input schema must be one the runtime
 * can register, must admit each input and must reject inputs of the wrong
 * shape, checked with the validator the runtime itself uses.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { fromJsonSchema } from '@modelcontextprotocol/server'
import {
  recordingSdk,
  withRuntimeSdk,
  type CustomersSdk,
} from '../../../sdk-generator-core/tests/generator/runtime-harness'
import {
  createRuntimeMcpServer,
  executeMcpOperationEffect,
} from '../../src/generator/artifact-workflows/mcp-runtime'
import { generateFixture } from '../generation/harness'

/** Core fixture the SDK and the MCP server are both generated from. */
const fixture = 'form-body-nested-shapes.json'

/** The same fixture, as the MCP harness reaches it from its own fixture folder. */
const fromMcpFixtures = `../../../sdk-generator-core/tests/fixtures/openapi/${fixture}`

/** One input per field shape, with the body both transports must send, percent-decoded. */
const shapes = [
  [
    'nested arrays',
    { matrix: [['a', 'b'], ['c']] },
    'matrix=a&matrix=b&matrix=c',
  ],
  [
    'an array inside an object',
    { filters: { tags: ['x', 'y'], ranges: [{ from: 1, to: 2 }] } },
    'filters[tags]=x&filters[tags]=y&filters[ranges][from]=1&filters[ranges][to]=2',
  ],
  ['a oneOf field', { contact: { phone: '555' } }, 'contact[phone]=555'],
  ['an anyOf field', { amount: 12 }, 'amount=12'],
  ['a map', { extra: { a: '1', b: '2' } }, 'extra[a]=1&extra[b]=2'],
  [
    'a nullable object',
    { billing: { city: 'Riyadh', zip: null } },
    'billing[city]=Riyadh',
  ],
  ['a nullable object sent as null', { billing: null }, ''],
  [
    'a recursive schema',
    { tree: { name: 'root', children: [{ name: 'leaf', children: [] }] } },
    'tree[name]=root&tree[children][name]=leaf',
  ],
] as const

/** Result of generating the fixture's MCP server. */
type Generated = Effect.Success<ReturnType<typeof generateFixture>>

/**
 * Call the generated tool once and hand back the body text the transport got.
 * @param generated - The generated MCP server.
 * @param body - Tool `body` argument.
 * @returns A lazy run yielding the serialized body; it dies when the fixture produced no tool or the call fails, both defects of the test setup.
 */
const sentByTool = (generated: Generated, body: object) =>
  Effect.gen(function* () {
    const [tool] = generated.runtimeDefinition.tools
    if (tool === undefined)
      return yield* Effect.die(new Error('The fixture produced no tool.'))
    const bodies: string[] = []
    yield* executeMcpOperationEffect(
      generated.runtimeDefinition,
      tool.operation,
      { body },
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

/**
 * Check one tool input against the tool's input schema.
 * @param generated - The generated MCP server.
 * @param input - Arguments of a tool call.
 * @returns A lazy check yielding the validator's issues, empty when the schema admits the input. The validator is the one the served runtime registers the tool with.
 */
const schemaIssues = (generated: Generated, input: object) =>
  Effect.promise(async () => {
    // The runtime registers a tool with this document: its schema with the shared components beside it. The cast is the runtime's own; the helper's type has no `components` key.
    const document = {
      ...generated.runtimeDefinition.tools[0]?.inputSchema,
      components: generated.runtimeDefinition.components,
    } as Parameters<typeof fromJsonSchema>[0]
    const result = await fromJsonSchema(document)['~standard'].validate(input)
    return result.issues ?? []
  })

it.live(
  'sends every nested shape exactly as the SDK method does',
  () =>
    withRuntimeSdk<CustomersSdk>(fixture, ({ module }) =>
      Effect.gen(function* () {
        const generated = yield* generateFixture(fromMcpFixtures).pipe(
          Effect.orDie,
        )
        expect(generated.diagnostics.map(({ code }) => code)).not.toContain(
          'MCP_BODY_SHAPE_UNSUPPORTED',
        )
        for (const [shape, fields, expected] of shapes) {
          const body = { email: 'a@b.co', ...fields }
          const { sdk, requests } = recordingSdk(
            module,
            () => new Response(null, { status: 204 }),
          )
          yield* Effect.promise(() => sdk.customers.createCustomer({ body }))
          const fromMcp = yield* sentByTool(generated, body)
          expect(fromMcp, shape).toBe(String(requests[0]?.body))
          expect(decodeURIComponent(fromMcp), shape).toBe(
            ['email=a@b.co', expected].filter(Boolean).join('&'),
          )
          expect(yield* schemaIssues(generated, { body }), shape).toEqual([])
        }
      }),
    ),
  120_000,
)

it.live(
  'registers a tool whose input schema describes the nested shapes',
  () =>
    Effect.gen(function* () {
      const generated = yield* generateFixture(fromMcpFixtures)
      // Registering compiles the input schema of every tool; an invalid schema throws here.
      createRuntimeMcpServer(generated.runtimeDefinition)
      const rejected = [
        { body: { email: 'a@b.co', matrix: 'a' } },
        { body: { email: 'a@b.co', contact: { fax: '1' } } },
        { body: { email: 'a@b.co', tree: { children: [] } } },
        { body: { email: 'a@b.co', extra: { a: 1 } } },
      ]
      for (const input of rejected)
        expect(
          (yield* schemaIssues(generated, input)).length,
          JSON.stringify(input),
        ).toBeGreaterThan(0)
    }),
  60_000,
)
