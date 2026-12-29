/**
 * Regression for the explicit modes of the generated `validateResponses`
 * option, beside `response-validation.spec.ts`, which covers the default. A
 * generated client is run against a stubbed `fetch` whose body violates the
 * contract: `warn` resolves with the body as received and gives the logger
 * the message and at most five issues, `off` resolves without checking, and a
 * per-call mode overrides the client's in both directions.
 */
import { expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  listPets,
  raw,
  recordingLogger,
  transport,
  withSdk,
} from './response-validation-harness'

it.live(
  'returns the raw body in warn and off mode, reporting only in warn',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const { logger, warnings } = recordingLogger()
        expect(
          yield* listPets(sdk, {
            ...transport,
            validateResponses: 'warn',
            logger,
          }),
        ).toEqual(raw)
        expect(warnings).toHaveLength(1)
        expect(warnings[0]?.message).toContain('listPets: 1 issue')
        expect(warnings[0]?.detail?.operation).toBe('listPets')
        expect(warnings[0]?.detail?.issues[0]?.path).toEqual([0, 'photoUrls'])
        expect(
          yield* listPets(sdk, {
            ...transport,
            validateResponses: 'off',
            logger,
          }),
        ).toEqual(raw)
        expect(warnings).toHaveLength(1)
      }),
    ),
  60_000,
)

it.live(
  'passes at most five issues to the logger and states the total',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const { logger, warnings } = recordingLogger()
        const many = Array.from({ length: 7 }, (_, id) => ({ id }))
        const settled = yield* listPets(sdk, {
          baseUrl: transport.baseUrl,
          fetch: () => Promise.resolve(Response.json(many)),
          logger,
        })
        expect(settled).toEqual({ body: many, error: undefined })
        expect(warnings).toHaveLength(1)
        expect(warnings[0]?.message).toContain('listPets: 7 issues')
        expect(warnings[0]?.detail?.issues).toHaveLength(5)
      }),
    ),
  60_000,
)

it.live(
  'lets a per-call mode override the client mode',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const { logger, warnings } = recordingLogger()
        const relaxed = yield* listPets(sdk, { ...transport, logger }, 'off')
        expect(relaxed).toEqual(raw)
        expect(warnings).toEqual([])
        const strict = yield* listPets(sdk, { ...transport, logger }, 'throw')
        expect(strict.error).toBeInstanceOf(sdk.ResponseValidationError)
        const fromOff = yield* listPets(
          sdk,
          { ...transport, validateResponses: 'off' },
          'throw',
        )
        expect(fromOff.error).toBeInstanceOf(sdk.ResponseValidationError)
      }),
    ),
  60_000,
)
