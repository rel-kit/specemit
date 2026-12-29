/**
 * Regression for the default of the generated `validateResponses` option. A
 * generated client is run against a stubbed `fetch` whose body violates the
 * contract. `warn` is the default (issue 62): the call resolves with the body
 * as received and reports the mismatch once, through `console.warn` unless
 * the client was given a `logger`. `throw` stays available and rejects with
 * the exported `ResponseValidationError`. `response-validation-modes.spec.ts`
 * covers `warn` and `off` set explicitly and the per-call override;
 * `response-validation-variants.spec.ts` checks the emitted text for every
 * HTTP client variant.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  driftedBody,
  listPets,
  raw,
  recordingLogger,
  transport,
  withSdk,
} from './response-validation-harness'

it.live(
  'returns the mismatching body by default and warns once on the console',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const consoleWarn = vi
          .spyOn(console, 'warn')
          .mockImplementation(() => undefined)
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => consoleWarn.mockRestore()),
        )
        expect(yield* listPets(sdk, transport)).toEqual(raw)
        expect(consoleWarn).toHaveBeenCalledTimes(1)
        expect(consoleWarn).toHaveBeenCalledWith(
          expect.stringContaining(
            'Response validation failed for listPets: 1 issue; first at 0.photoUrls: ',
          ),
          {
            operation: 'listPets',
            issues: [expect.objectContaining({ path: [0, 'photoUrls'] })],
          },
        )
      }).pipe(Effect.scoped),
    ),
  60_000,
)

it.live(
  'accepts a matching body without a report',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const { logger, warnings } = recordingLogger()
        const valid = [{ id: 1, photoUrls: [] }]
        const accepted = yield* listPets(sdk, {
          baseUrl: transport.baseUrl,
          fetch: () => Promise.resolve(Response.json(valid)),
          logger,
        })
        expect(accepted).toEqual({ body: valid, error: undefined })
        expect(warnings).toEqual([])
      }),
    ),
  60_000,
)

it.live(
  'throws a typed error when the client is set to throw',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const { logger, warnings } = recordingLogger()
        const { body, error } = yield* listPets(sdk, {
          ...transport,
          validateResponses: 'throw',
          logger,
        })
        expect(body).toBeUndefined()
        expect(error).toBeInstanceOf(sdk.ResponseValidationError)
        expect(error).toBeInstanceOf(Error)
        expect(error?.name).toBe('ResponseValidationError')
        expect(error?.operation).toBe('listPets')
        expect(error?.issues[0]?.path).toEqual([0, 'photoUrls'])
        expect(error?.response).toEqual(driftedBody)
        expect(error?.cause?.name).toBe('ZodError')
        expect(error?.message).toContain('listPets: 1 issue')
        expect(warnings).toEqual([])
      }),
    ),
  60_000,
)
