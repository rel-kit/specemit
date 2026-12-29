/**
 * Spec for the parameter defects that are mapped instead of skipped (issue
 * #14): parameters that share an input identifier get distinct, readable
 * names while their wire names stay exact; a path template variable with no
 * declared parameter becomes a required string; an optional parameter with no
 * supported serialization is left out of its tool. The adapted projects are
 * also type-checked with the real compiler.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, toolNames, verifyFixture } from './harness'

/**
 * Input schema of one generated tool.
 * @param result - Generator result.
 * @param name - Tool name.
 * @returns The JSON Schema of the tool's flat input object.
 */
const inputOf = (
  result: Effect.Success<ReturnType<typeof generateFixture>>,
  name: string,
) => result.runtimeDefinition.tools.find((tool) => tool.name === name)

describe('colliding parameter names', () => {
  it.effect('are disambiguated with exact wire names', () =>
    Effect.gen(function* () {
      const result = yield* generateFixture('colliding-parameter-names.json')
      expect(toolNames(result)).toEqual(['listCalls', 'getCall', 'getThread'])
      expect(result.skipped).toEqual([])
      const listCalls = inputOf(result, 'listCalls')
      expect(Object.keys(Object(listCalls?.inputSchema.properties))).toEqual([
        'startTime',
        'startTimeLt',
        'startTimeGt',
      ])
      expect(listCalls?.operation.parameters).toEqual([
        { name: 'StartTime', in: 'query' },
        { name: 'StartTime<', inputName: 'startTimeLt', in: 'query' },
        { name: 'StartTime>', inputName: 'startTimeGt', in: 'query' },
      ])
      expect(inputOf(result, 'getCall')?.operation.parameters).toEqual([
        { name: 'id', in: 'path' },
        { name: 'id', inputName: 'idQuery', in: 'query' },
      ])
      // Declared query first: the path still keeps `id`, as in the SDK method.
      const thread = inputOf(result, 'getThread')
      expect(thread?.operation.parameters).toContainEqual({
        name: 'id',
        inputName: 'idQuery',
        in: 'query',
      })
      expect(Object(thread?.inputSchema.properties).id).toEqual({
        type: 'string',
      })
      expect(Object(thread?.inputSchema.properties).idQuery).toEqual({
        type: 'integer',
      })
      const notes = result.diagnostics.filter(
        (diagnostic) => diagnostic.code === 'MCP_PARAMETER_NAME_DISAMBIGUATED',
      )
      expect(notes.map((note) => [note.severity, note.operationId])).toEqual([
        ['info', 'listCalls'],
        ['info', 'listCalls'],
        ['info', 'getCall'],
        ['info', 'getThread'],
      ])
      const sdk = result.files.find((file) =>
        file.path.endsWith('resources/calls/calls.ts'),
      )
      expect(sdk?.content).toMatch(/'StartTime<':[^,]*data\.startTimeLt/s)
      expect(sdk?.content).toMatch(/'StartTime>':[^,]*data\.startTimeGt/s)
    }),
  )
})

describe('undeclared path template variable', () => {
  it.effect('becomes a required string parameter with a warning', () =>
    Effect.gen(function* () {
      const result = yield* generateFixture(
        'undeclared-path-template-variable.json',
      )
      expect(toolNames(result)).toEqual(['listOrders', 'trackOrder'])
      const schema = inputOf(result, 'trackOrder')?.inputSchema
      expect(Object(schema?.properties).orderId).toEqual({ type: 'string' })
      expect(schema?.required).toEqual(['orderId', 'body'])
      expect(
        result.diagnostics.filter(
          (diagnostic) => diagnostic.code === 'MCP_PATH_PARAMETER_SYNTHESIZED',
        ),
      ).toMatchObject([
        {
          severity: 'warning',
          operationId: 'trackOrder',
          pointer: '/paths/~1orders~1{order_id}~1track/post',
        },
      ])
    }),
  )
})

describe('optional parameter with no supported serialization', () => {
  it.effect('is left out of its tool with a warning', () =>
    Effect.gen(function* () {
      const result = yield* generateFixture('ambiguous-parameter-shape.json')
      const listEvents = inputOf(result, 'listEvents')
      expect(Object.keys(Object(listEvents?.inputSchema.properties))).toEqual([
        'limit',
      ])
      expect(listEvents?.operation.parameters).toEqual([
        { name: 'limit', in: 'query' },
      ])
      expect(
        result.diagnostics.filter(
          (diagnostic) => diagnostic.code === 'MCP_PARAMETER_OMITTED',
        ),
      ).toMatchObject([{ severity: 'warning', operationId: 'listEvents' }])
    }),
  )

  it.effect('fails the operation in strict mode instead', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        generateFixture('ambiguous-parameter-shape.json', {
          strict: true,
          operationIds: ['listEvents'],
        }),
      )
      expect(error.code).toBe('MCP_PARAMETER_SHAPE_UNSUPPORTED')
    }),
  )
})

describe('adapted projects', () => {
  it.live.each([
    'colliding-parameter-names.json',
    'undeclared-path-template-variable.json',
  ])(
    '%s passes strict TypeScript verification',
    (fixture) =>
      Effect.gen(function* () {
        const result = yield* verifyFixture(fixture)
        expect(result.files.length).toBeGreaterThan(0)
      }),
    120_000,
  )
})
