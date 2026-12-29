/**
 * Spec for what a generated MCP tool does with an upstream body that does
 * not match its schema, now that the embedded SDK's own default is `warn`
 * (issue 62). The generated `createServer` sets `validateResponses: 'throw'`
 * on its SDK client, so the SDK rejects with `ResponseValidationError`, the
 * tool reports `API_RESPONSE_INVALID`, and nothing is written to the console.
 * A caller that passes `warn` gets the SDK's one console report; the tool
 * still reports `API_RESPONSE_INVALID`, because it checks its own output
 * against the same schema. The project is generated from an inline contract
 * and run against a stubbed `fetch`.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import { callGeneratedTool } from './mcp-project-harness'

/** One operation whose response requires `photoUrls`. */
const contract = JSON.stringify({
  openapi: '3.0.3',
  info: { title: 'Drifted pets', version: '1' },
  servers: [{ url: 'https://api.example.test' }],
  paths: {
    '/pets': {
      get: {
        operationId: 'listPets',
        tags: ['pets'],
        responses: {
          '200': {
            description: 'Pets',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['photoUrls'],
                  properties: {
                    photoUrls: { type: 'array', items: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
})

/** Config whose upstream answers with a body that lacks `photoUrls`. */
const drifted = {
  baseUrl: 'https://api.example.test',
  fetch: () => Promise.resolve(Response.json({ unexpected: true })),
}

/**
 * Silence and record `console.warn` until the scope closes.
 * @returns A lazy scoped Effect yielding the spy.
 */
const spyOnConsoleWarn = Effect.acquireRelease(
  Effect.sync(() =>
    vi.spyOn(console, 'warn').mockImplementation(() => undefined),
  ),
  (spy) => Effect.sync(() => spy.mockRestore()),
)

it.live(
  'reports a mismatching body as API_RESPONSE_INVALID without a console warning',
  () =>
    Effect.gen(function* () {
      const consoleWarn = yield* spyOnConsoleWarn
      const outcome = yield* callGeneratedTool(contract, 'listPets', drifted)
      expect(outcome).toEqual({ isError: true, code: 'API_RESPONSE_INVALID' })
      expect(consoleWarn).not.toHaveBeenCalled()
    }).pipe(Effect.scoped),
  120_000,
)

it.live(
  'keeps the error code when the caller sets the SDK to warn',
  () =>
    Effect.gen(function* () {
      const consoleWarn = yield* spyOnConsoleWarn
      const outcome = yield* callGeneratedTool(contract, 'listPets', {
        ...drifted,
        validateResponses: 'warn',
      })
      expect(outcome).toEqual({ isError: true, code: 'API_RESPONSE_INVALID' })
      expect(consoleWarn).toHaveBeenCalledTimes(1)
      expect(consoleWarn.mock.calls[0]?.[0]).toContain(
        'Response validation failed for listPets',
      )
    }).pipe(Effect.scoped),
  120_000,
)
