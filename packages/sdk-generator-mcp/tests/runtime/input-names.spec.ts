/**
 * Spec for the served runtime's use of a recorded input name: a tool argument
 * given under the disambiguated property is sent under the parameter's exact
 * wire name, and a parameter without a recorded name still reads the
 * identifier of its wire name.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  executeMcpOperationEffect,
  mcpRuntimeDefinitionSchema,
  mcpRuntimeOperationSchema,
} from '../../src/generator/artifact-workflows/mcp-runtime'

/** Runtime definition with a fixed base URL and no credentials. */
const definition = mcpRuntimeDefinitionSchema.parse({
  schemaVersion: 1,
  name: 'input-names-fixture',
  source: { rawSha256: 'a'.repeat(64), canonicalSha256: 'b'.repeat(64) },
  timeoutMs: 1000,
  fixedBaseUrl: 'https://fixture.invalid',
  authentication: [],
  serverEnvironment: {},
  components: {},
  tools: [],
})

/** Three query parameters that share the identifier `startTime`. */
const operation = mcpRuntimeOperationSchema.parse({
  id: 'listCalls',
  method: 'GET',
  path: '/calls',
  parameters: [
    { name: 'StartTime', in: 'query' },
    { name: 'StartTime<', inputName: 'startTimeLt', in: 'query' },
    { name: 'StartTime>', inputName: 'startTimeGt', in: 'query' },
  ],
  servers: [],
  security: [],
})

describe('served runtime input names', () => {
  it.effect('sends each argument under its exact wire name', () =>
    Effect.gen(function* () {
      const requested: URL[] = []
      yield* executeMcpOperationEffect(
        definition,
        operation,
        { startTime: 'a', startTimeLt: 'b', startTimeGt: 'c' },
        undefined,
        {
          env: {},
          fetch: (input) => {
            requested.push(new URL(String(input)))
            return Promise.resolve(Response.json({ ok: true }))
          },
        },
      )
      expect([...(requested[0]?.searchParams.entries() ?? [])]).toEqual([
        ['StartTime', 'a'],
        ['StartTime<', 'b'],
        ['StartTime>', 'c'],
      ])
    }),
  )
})
