import { describe, expect, it } from '@effect/vitest'
import * as Clock from 'effect/Clock'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { vi } from 'vitest'
import {
  ChildProcessSpawner,
  ExitCode,
} from 'effect/process/ChildProcessSpawner'

import { createTestConfig } from '../../../sdk-generator/src/generator/generate/__tests__/mocks'
import {
  GeneratorPolicies,
  type GeneratorPoliciesShape,
} from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPolicies'
import { OutputProcessorService } from '@specemit/sdk-generator-core/generator/effect-core/OutputProcessorService'

/**
 * Policies used by regression verification.
 */
const policies: GeneratorPoliciesShape = {
  inputTimeout: Duration.seconds(30),
  outputProcessorTimeout: Duration.millis(20),
  runConcurrency: 1,
}

/**
 * Config used by regression verification.
 */
const config = createTestConfig({
  client: { name: 'fetch' },
  configFile: '',
  debug: false,
  dryRun: false,
  exportCore: true,
  input: '',
  output: {
    format: 'prettier',
    path: '/out',
  },
  plugins: [],
  schemas: {},
  services: {},
  types: {},
  useOptions: false,
})

/**
 * Controlled clock used by regression verification.
 */
const controlledClock: Clock.Clock = {
  currentTimeMillis: Effect.succeed(1_234),
  /**
   * Current time millis unsafe for regression verification.
   * @returns The `number` result.
   */
  currentTimeMillisUnsafe: () => 1_234,
  currentTimeNanos: Effect.succeed(1_234_000_000n),
  /**
   * Current time nanos unsafe for regression verification.
   * @returns The `bigint` result.
   */
  currentTimeNanosUnsafe: () => 1_234_000_000n,
  monotonicTimeNanos: Effect.succeed(1_234_000_000n),
  /**
   * Read the fixed monotonic test instant without changing wall-clock semantics.
   * @returns Nanoseconds at the fixture's deterministic instant.
   */
  monotonicTimeNanosUnsafe: () => 1_234_000_000n,
  /**
   * Sleep for regression verification.
   * @returns A lazy `Effect.Effect<void, never, never>`; execution and interruption belong to the caller's runtime.
   */
  sleep: () => Effect.void,
}

/**
 * Run processor effect for regression verification.
 * @param exitCode - Child process exit status used to select the existing result policy.
 * @returns A lazy `Effect.Effect<void, import("packages/sdk-generator/src/generator/effect-core/GeneratorErrors").OutputProcessorError, never>`; execution and interruption belong to the caller's runtime.
 */
const runProcessorEffect = (
  exitCode: ChildProcessSpawner['Service']['exitCode'],
) =>
  Effect.gen(function* () {
    const processor = yield* OutputProcessorService
    yield* processor.process(config)
  }).pipe(
    Effect.provide(OutputProcessorService.layer),
    Effect.provide(
      Layer.mergeAll(
        Layer.succeed(GeneratorPolicies, policies),
        Layer.succeed(
          ChildProcessSpawner,
          ChildProcessSpawner.of({
            exitCode,
            /**
             * Lines for regression verification.
             * @returns A lazy `Effect.Effect<never[], never, never>`; execution and interruption belong to the caller's runtime.
             */
            lines: () => Effect.succeed([]),
            spawn: vi.fn(),
            streamLines: vi.fn(),
            streamString: vi.fn(),
            /**
             * String for regression verification.
             * @returns A lazy `Effect.Effect<string, never, never>`; execution and interruption belong to the caller's runtime.
             */
            string: () => Effect.succeed(''),
          }),
        ),
      ),
    ),
  )

/**
 * Run processor for regression verification.
 * @param exitCode - Child process exit status used to select the existing result policy.
 * @returns A Promise resolving to `void`; rejections retain the boundary's error translation.
 */
const runProcessor = (exitCode: ChildProcessSpawner['Service']['exitCode']) =>
  Effect.runPromise(runProcessorEffect(exitCode))

describe('OutputProcessorService', () => {
  it('succeeds when the formatter exits cleanly', async () => {
    await runProcessor(() => Effect.succeed(ExitCode(0)))
  })

  it('fails when the formatter exits non-zero', async () => {
    await expect(
      runProcessor(() => Effect.succeed(ExitCode(1))),
    ).rejects.toMatchObject({
      _tag: 'OutputProcessorError',
      command: 'prettier',
    })
  })

  it.effect('uses a controlled Clock layer in Effect tests', () =>
    Clock.currentTimeMillis.pipe(
      Effect.tap((currentTime) =>
        Effect.sync(() => {
          expect(currentTime).toBe(1_234)
        }),
      ),
      Effect.provideService(Clock.Clock, controlledClock),
    ),
  )

  it('interrupts timed-out process waits so cleanup finalizers run', async () => {
    let finalized = false

    await expect(
      runProcessor(() =>
        Effect.never.pipe(
          Effect.ensuring(
            Effect.sync(() => {
              finalized = true
            }),
          ),
        ),
      ),
    ).rejects.toMatchObject({
      _tag: 'OutputProcessorError',
      command: 'output-processors',
      reason: 'output-processor-timeout',
    })
    expect(finalized).toBe(true)
  })
})
