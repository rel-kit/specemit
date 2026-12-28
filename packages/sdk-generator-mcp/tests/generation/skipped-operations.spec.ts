/**
 * Spec for operations that cannot become MCP tools (issue #14): a binary
 * response, a required parameter with no unambiguous serialization and an
 * unsupported request media type each leave their operation out with a
 * warning that keeps the original code, pointer and operation id, while the
 * server is generated from the remaining operations. `strict`, an operation
 * selected by id and a selection with nothing left still fail.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { generateFixture, toolNames } from './harness'

/** Each fixture with the operation it loses and why. */
const cases = [
  {
    fixture: 'binary-response-operation.json',
    kept: ['listReports'],
    operationId: 'downloadReport',
    code: 'MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED',
    pointer: '/paths/~1reports~1{id}~1content/get',
  },
  {
    fixture: 'ambiguous-parameter-shape.json',
    kept: ['listEvents', 'listReports'],
    operationId: 'listEntitlements',
    code: 'MCP_PARAMETER_SHAPE_UNSUPPORTED',
    pointer: '/paths/~1entitlements/get',
  },
  {
    fixture: 'unsupported-request-media-type.json',
    kept: ['listDisputes'],
    operationId: 'appealDispute',
    code: 'MCP_BODY_MEDIA_TYPE_UNSUPPORTED',
    pointer: '/paths/~1disputes~1{id}~1appeal/post',
  },
]

describe('operations with no tool mapping', () => {
  it.effect.each(cases)(
    '$fixture: the operation is skipped with a warning and the rest is generated',
    ({ fixture, kept, operationId, code, pointer }) =>
      Effect.gen(function* () {
        const result = yield* generateFixture(fixture)
        expect(toolNames(result)).toEqual(kept)
        expect(result.skipped).toMatchObject([{ operationId, code, pointer }])
        expect(
          result.diagnostics.filter((diagnostic) => diagnostic.code === code),
        ).toMatchObject([
          { severity: 'warning', phase: 'mcp-schema', operationId, pointer },
        ])
        expect(result.manifest.operationCount).toBe(kept.length)
        const server = result.files.find((file) => file.path === 'README.md')
        expect(server?.content).toContain(`with ${kept.length} tools`)
        expect(
          result.files.some((file) => file.content.includes(operationId)),
        ).toBe(false)
      }),
  )

  it.effect.each(cases)(
    '$fixture: strict fails with the original code and pointer',
    ({ fixture, code, pointer }) =>
      Effect.gen(function* () {
        const error = yield* Effect.flip(
          generateFixture(fixture, { strict: true }),
        )
        expect(error.code).toBe(code)
        expect(error.diagnostics).toMatchObject([
          { code, severity: 'error', pointer },
        ])
      }),
  )

  it.effect('an operation selected by id is never skipped silently', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        generateFixture('binary-response-operation.json', {
          operationIds: ['listReports', 'downloadReport'],
        }),
      )
      expect(error.code).toBe('MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED')
      expect(error.diagnostics[0]?.pointer).toBe(
        '/paths/~1reports~1{id}~1content/get',
      )
    }),
  )

  it.effect('fails when no selected operation can become a tool', () =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        generateFixture('binary-response-operation.json', {
          methods: ['GET'],
          excludeOperationIds: ['listReports'],
        }),
      )
      expect(error.code).toBe('MCP_RESPONSE_MEDIA_TYPE_UNSUPPORTED')
      expect(error.phase).toBe('mcp-schema')
      expect(error.diagnostics).toMatchObject([
        { severity: 'error', operationId: 'downloadReport' },
      ])
    }),
  )
})
