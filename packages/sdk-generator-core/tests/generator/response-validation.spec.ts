/**
 * Regression for the generated `validateResponses` option. A generated client
 * is run against a stubbed `fetch` whose body violates the contract, in each
 * mode: `throw` (also the default) rejects with the exported
 * `ResponseValidationError` and still resolves a matching body, `warn` resolves with the body as received and
 * reports through `logger.warn`, and `off` resolves without checking. A
 * per-call mode overrides the client's. `response-validation-variants.spec.ts`
 * checks the emitted text for every HTTP client variant.
 */
import { describe, expect, it } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'
import { rendering } from './generated-names-harness'
import {
  driftedBody,
  driftedFetch,
  importGeneratedSdk,
  type GeneratedSdkConfig,
  type GeneratedSdkModule,
  type GeneratedValidationError,
  type ReportedDetail,
  type ValidationMode,
} from './response-validation-harness'

/** Options shared by every client the spec builds. */
const transport = { baseUrl: 'https://example.test', fetch: driftedFetch }

/**
 * Build a logger that records `warn` calls.
 * @returns The logger and the recorded messages and details.
 */
const recordingLogger = () => {
  const warnings: Array<{
    message: string
    detail: ReportedDetail | undefined
  }> = []
  const ignore = () => undefined
  const logger: NonNullable<GeneratedSdkConfig['logger']> = {
    debug: ignore,
    error: ignore,
    info: ignore,
    warn: (message, detail) => void warnings.push({ message, detail }),
  }
  return { logger, warnings }
}

/**
 * Call `listPets` on a new client and capture how the call settles.
 * @param sdk - Imported generated module.
 * @param config - Client options for this call.
 * @param mode - Per-call validation mode, when the test passes one.
 * @returns A lazy Effect yielding the resolved body or the rejection, never failing.
 */
const listPets = (
  sdk: GeneratedSdkModule,
  config: GeneratedSdkConfig,
  mode?: ValidationMode,
) =>
  Effect.promise(() =>
    new sdk.default(config).pets
      .listPets({}, mode === undefined ? {} : { validateResponses: mode })
      .then(
        (body) => ({ body, error: undefined }),
        (error: GeneratedValidationError) => ({ body: undefined, error }),
      ),
  )

/**
 * Run a test body against the imported fixture SDK and remove its files afterwards.
 * @param use - Test body receiving the generated module.
 * @returns A lazy Effect with the generator, platform and scope provided.
 */
const withSdk = (use: (sdk: GeneratedSdkModule) => Effect.Effect<void>) =>
  importGeneratedSdk().pipe(
    Effect.flatMap(use),
    Effect.scoped,
    Effect.provide(Layer.merge(NodeGeneratorPlatform, rendering)),
  )

describe('generated response validation', () => {
  it.live(
    'throws a typed error by default and accepts a matching body',
    () =>
      withSdk((sdk) =>
        Effect.gen(function* () {
          for (const config of [
            transport,
            { ...transport, validateResponses: 'throw' as const },
          ]) {
            const { body, error } = yield* listPets(sdk, config)
            expect(body).toBeUndefined()
            expect(error).toBeInstanceOf(sdk.ResponseValidationError)
            expect(error).toBeInstanceOf(Error)
            expect(error?.name).toBe('ResponseValidationError')
            expect(error?.operation).toBe('listPets')
            expect(error?.issues[0]?.path).toEqual([0, 'photoUrls'])
            expect(error?.response).toEqual(driftedBody)
            expect(error?.cause?.name).toBe('ZodError')
            expect(error?.message).toContain('listPets: 1 issue')
          }
          const valid = [{ id: 1, photoUrls: [] }]
          const accepted = yield* listPets(sdk, {
            baseUrl: transport.baseUrl,
            fetch: () => Promise.resolve(Response.json(valid)),
          })
          expect(accepted).toEqual({ body: valid, error: undefined })
        }),
      ),
    60_000,
  )

  it.live(
    'returns the raw body in warn and off mode, reporting only in warn',
    () =>
      withSdk((sdk) =>
        Effect.gen(function* () {
          const { logger, warnings } = recordingLogger()
          const raw = { body: driftedBody, error: undefined }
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
    'lets a per-call mode override the client mode',
    () =>
      withSdk((sdk) =>
        Effect.gen(function* () {
          const relaxed = yield* listPets(sdk, transport, 'off')
          expect(relaxed).toEqual({ body: driftedBody, error: undefined })
          const strict = yield* listPets(
            sdk,
            { ...transport, validateResponses: 'off' },
            'throw',
          )
          expect(strict.error).toBeInstanceOf(sdk.ResponseValidationError)
        }),
      ),
    60_000,
  )
})
