import { describe, expect, it } from '@effect/vitest'
import * as Cause from 'effect/Cause'
import * as Deferred from 'effect/Deferred'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Fiber from 'effect/Fiber'
import * as Logger from 'effect/Logger'
import * as Metric from 'effect/Metric'
import * as References from 'effect/References'
import * as Schema from 'effect/Schema'
import { TestClock } from 'effect/testing'
import {
  observeOperation,
  operationCount,
  operationDuration,
  workloadCount,
} from '../../src/observability'
import { ResourceFailure } from '../../src/runtime.schemas'
import { workflowFailure } from '../../src/generator/artifact-workflows/core'

describe('standalone domain outcomes', () => {
  it.effect(
    'preserves mixed causes and reports their failure evidence at Error',
    () =>
      Effect.gen(function* () {
        const lines: string[] = []
        const registry: Metric.MetricRegistry = new Map()
        /** Capture the actual logger's safe annotations and configured severity. */
        const sink = Logger.make((options) => {
          lines.push(
            JSON.stringify({
              level: options.logLevel,
              fields: options.fiber.getRef(References.CurrentLogAnnotations),
              message: options.message,
            }),
          )
        })
        const cases = [
          {
            operation: 'test.mixedDefect',
            outcome: 'defect',
            cause: Cause.combine(
              Cause.interrupt(1),
              Cause.die('private-defect'),
            ),
          },
          {
            operation: 'test.mixedFailure',
            outcome: 'failure',
            cause: Cause.combine(
              Cause.interrupt(1),
              Cause.fail('private-failure'),
            ),
          },
        ] as const
        yield* Effect.forEach(cases, (entry) =>
          Effect.gen(function* () {
            const exit = yield* Effect.exit(
              observeOperation(entry.operation, Effect.failCause(entry.cause)),
            )
            // Named spans add stack annotations; the original reason kinds and payloads remain identical.
            expect(Exit.isFailure(exit) && JSON.stringify(exit.cause)).toBe(
              JSON.stringify(entry.cause),
            )
            expect(
              (yield* Metric.value(
                Metric.withAttributes(operationCount, {
                  operation: entry.operation,
                  outcome: entry.outcome,
                }),
              )).count,
            ).toBe(1)
          }),
        ).pipe(
          Effect.provideService(Metric.MetricRegistry, registry),
          Effect.provide(Logger.layer([sink])),
          Effect.provideService(References.MinimumLogLevel, 'Warn'),
        )
        expect(lines).toHaveLength(2)
        expect(
          lines.every(
            (line) =>
              line.includes('Error') && line.includes('Operation failed'),
          ),
        ).toBe(true)
        expect(lines.join('\n')).not.toMatch(/private-defect|private-failure/)
      }),
  )

  it.effect(
    'records successful workload totals at the configured sink without logging result payloads',
    () =>
      Effect.gen(function* () {
        const lines: string[] = []
        const registry: Metric.MetricRegistry = new Map()
        /** Collect actual configured log annotations for the owning operation. */
        const sink = Logger.make((options) =>
          lines.push(
            JSON.stringify(
              options.fiber.getRef(References.CurrentLogAnnotations),
            ),
          ),
        )
        yield* Effect.gen(function* () {
          const result = yield* observeOperation(
            'test.workload',
            Effect.succeed({ files: ['a', 'b'], document: 'private-document' }),
            'Info',
            (value) => ({ files: value.files.length }),
          )
          expect(result.document).toBe('private-document')
          expect(
            (yield* Metric.value(
              Metric.withAttributes(workloadCount, {
                operation: 'test.workload',
                workload: 'files',
              }),
            )).count,
          ).toBe(2)
        }).pipe(
          Effect.provideService(Metric.MetricRegistry, registry),
          Effect.provide(Logger.layer([sink])),
          Effect.provideService(References.MinimumLogLevel, 'Info'),
        )
        expect(lines).toHaveLength(1)
        expect(lines[0]).toContain('"files":2')
        expect(lines[0]).not.toContain('private-document')
      }),
  )

  it.effect(
    'emits configured Info/Warn sinks, redacts errors, and records typed recovery',
    () =>
      Effect.gen(function* () {
        const lines: string[] = []

        /**
         * Sink for regression verification.
         */
        const sink = Logger.make((options) => {
          lines.push(
            JSON.stringify({
              level: options.logLevel,
              message: options.message,
              fields: options.fiber.getRef(References.CurrentLogAnnotations),
            }),
          )
        })
        yield* observeOperation(
          'test.recovery',
          Effect.fail(
            workflowFailure('TEST', 'test', 'Authorization: secret-document'),
          ).pipe(
            Effect.catchTag('ArtifactWorkflowError', () =>
              Effect.logWarning('Recovered typed failure').pipe(
                Effect.as('recovered'),
              ),
            ),
          ),
        ).pipe(
          Effect.provide(Logger.layer([sink])),
          Effect.provideService(References.MinimumLogLevel, 'Info'),
        )
        expect(lines.some((line) => line.includes('Operation completed'))).toBe(
          true,
        )
        expect(
          lines.some(
            (line) =>
              line.includes('Recovered typed failure') && line.includes('Warn'),
          ),
        ).toBe(true)
        expect(lines.some((line) => line.includes('Operation started'))).toBe(
          false,
        )
        expect(lines.join('\n')).not.toMatch(/Authorization|secret-document/)
        lines.length = 0
        yield* Effect.exit(
          observeOperation(
            'test.failure',
            Effect.fail(workflowFailure('TEST', 'test', 'secret-document')),
          ),
        ).pipe(
          Effect.provide(Logger.layer([sink])),
          Effect.provideService(References.MinimumLogLevel, 'Warn'),
        )
        expect(lines).toHaveLength(1)
        expect(lines[0]).toContain('Operation failed')
        expect(lines[0]).not.toContain('secret-document')
      }),
  )

  it.effect('keeps child logging levels local and inherits annotations', () =>
    Effect.gen(function* () {
      const lines: string[] = []

      /**
       * Sink for regression verification.
       */
      const sink = Logger.make((options) => {
        lines.push(
          JSON.stringify({
            message: options.message,
            fields: options.fiber.getRef(References.CurrentLogAnnotations),
          }),
        )
      })
      yield* Effect.gen(function* () {
        const child = yield* Effect.logDebug('child-visible').pipe(
          Effect.provideService(References.MinimumLogLevel, 'Debug'),
          Effect.forkScoped,
        )
        const sibling = yield* Effect.logDebug('sibling-hidden').pipe(
          Effect.forkScoped,
        )
        yield* Fiber.join(child)
        yield* Fiber.join(sibling)
        yield* Effect.logDebug('parent-hidden')
        yield* Effect.logInfo('parent-visible')
      }).pipe(
        Effect.annotateLogs({ run: 'fixture' }),
        Effect.provide(Logger.layer([sink])),
        Effect.provideService(References.MinimumLogLevel, 'Info'),
      )
      expect(lines).toHaveLength(2)
      expect(lines.join('\n')).toContain('child-visible')
      expect(lines.join('\n')).toContain('parent-visible')
      expect(lines.every((line) => line.includes('fixture'))).toBe(true)
    }),
  )

  it.effect(
    'measures controlled monotonic durations and distinguishes interruption from defects',
    () =>
      Effect.gen(function* () {
        const ready = yield* Deferred.make<void>()
        const registry: Metric.MetricRegistry = new Map()
        yield* Effect.gen(function* () {
          const worker = yield* observeOperation(
            'test.interrupt',
            Deferred.succeed(ready, undefined).pipe(
              Effect.andThen(Effect.sleep('10 seconds')),
            ),
          ).pipe(Effect.forkScoped)
          yield* Deferred.await(ready)
          yield* TestClock.adjust('1 second')
          yield* Fiber.interrupt(worker)
          const interruption = yield* Fiber.await(worker)
          expect(
            Exit.isFailure(interruption) &&
              Cause.hasInterrupts(interruption.cause),
          ).toBe(true)
          const defect = yield* Effect.exit(
            observeOperation('test.defect', Effect.die('fixture defect')),
          )
          expect(Exit.isFailure(defect) && Cause.hasDies(defect.cause)).toBe(
            true,
          )
          expect(
            (yield* Metric.value(
              Metric.withAttributes(operationCount, {
                operation: 'test.interrupt',
                outcome: 'interruption',
              }),
            )).count,
          ).toBe(1)
          expect(
            (yield* Metric.value(
              Metric.withAttributes(operationDuration, {
                operation: 'test.interrupt',
                outcome: 'interruption',
              }),
            )).sum,
          ).toBe(1000)
        }).pipe(Effect.provideService(Metric.MetricRegistry, registry))
      }),
  )

  it.effect(
    'round trips schema errors and recovers Data errors without losing public tags',
    () =>
      Effect.gen(function* () {
        const original = new ResourceFailure({
          operation: 'fixture',
          reason: 'deadline',
        })
        const encoded = Schema.encodeSync(ResourceFailure)(original)
        const decoded = Schema.decodeUnknownSync(ResourceFailure)(
          JSON.parse(JSON.stringify(encoded)),
        )
        expect(decoded._tag).toBe('ResourceFailure')
        expect(decoded.reason).toBe('deadline')
        const recovered = yield* Effect.fail(
          workflowFailure('TEST', 'fixture', 'safe', '/paths'),
        ).pipe(
          Effect.catchTag('ArtifactWorkflowError', (failure) =>
            Effect.succeed(failure.diagnostics[0]?.pointer),
          ),
        )
        expect(recovered).toBe('/paths')
      }),
  )
})
