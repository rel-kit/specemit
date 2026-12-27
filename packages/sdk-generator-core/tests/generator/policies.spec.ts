import { describe, expect, it } from '@effect/vitest'
import * as ConfigProvider from 'effect/ConfigProvider'
import * as Effect from 'effect/Effect'
import * as Result from 'effect/Result'
import { GeneratorPolicies } from '../../src/generator/effect-core/GeneratorPolicies'

describe('operational policy injection', () => {
  it.effect(
    'reads a substituted provider and rejects nonpositive concurrency as typed configuration failure',
    () =>
      Effect.gen(function* () {
        const policies = yield* GeneratorPolicies.make.pipe(
          Effect.provideService(
            ConfigProvider.ConfigProvider,
            ConfigProvider.fromUnknown({
              SPECEMIT_RUN_CONCURRENCY: '3',
              SPECEMIT_INPUT_TIMEOUT: '2 seconds',
            }),
          ),
        )
        expect(policies.runConcurrency).toBe(3)
        const invalid = yield* Effect.result(
          GeneratorPolicies.make.pipe(
            Effect.provideService(
              ConfigProvider.ConfigProvider,
              ConfigProvider.fromUnknown({ SPECEMIT_RUN_CONCURRENCY: '0' }),
            ),
          ),
        )
        expect(Result.isFailure(invalid) && invalid.failure._tag).toBe(
          'ConfigError',
        )
      }),
  )
})
