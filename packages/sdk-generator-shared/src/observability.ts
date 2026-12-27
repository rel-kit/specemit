import * as Cause from 'effect/Cause'
import * as Clock from 'effect/Clock'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Metric from 'effect/Metric'
import type { OperationWorkload } from './observability.types'

/** Counts completed domain operations using bounded operation and outcome labels. */
export const operationCount = Metric.counter('specemit.operation.count', {
  incremental: true,
})

/** Successful domain workload totals, labeled only with fixed operation and count names. */
export const workloadCount = Metric.counter('specemit.workload.count', {
  incremental: true,
})

/** Records elapsed monotonic milliseconds rather than wall-clock adjustments. */
export const operationDuration = Metric.histogram(
  'specemit.operation.duration_ms',
  {
    boundaries: [1, 10, 50, 100, 500, 1000, 5000, 30000, 120000, 600000],
  },
)

/**
 * Observe one owning operation without exposing document contents, credentials or error payloads.
 * @typeParam A - Successful operation value.
 * @typeParam E - Typed domain failures retained unchanged.
 * @typeParam R - Services required by the operation.
 * @param operation - A constant name from the owning domain; never user input.
 * @param program - Lazy workflow whose final outcome is measured.
 * @returns The original workflow with structured logs, metrics and a span, including interruption.
 * @remarks Sinks and minimum levels are inherited from the invocation context. Facade aliases do not instrument twice.
 * @param successLevel - Completion log level; Debug suppresses noisy detail at ordinary Info sinks.
 * @param summarize - Optional pure result counter; its keys are constant workload labels owned by the domain.
 */
export const observeOperation = <A, E, R>(
  operation: string,
  program: Effect.Effect<A, E, R>,
  successLevel: 'Info' | 'Debug' = 'Info',
  summarize?: OperationWorkload<A>,
): Effect.Effect<A, E, R> =>
  Effect.gen(function* () {
    const started = yield* Clock.monotonicTimeNanos
    yield* Effect.logDebug('Operation started').pipe(
      Effect.annotateLogs({ operation }),
    )
    return yield* program.pipe(
      Effect.onExit((exit) =>
        Effect.gen(function* () {
          const finished = yield* Clock.monotonicTimeNanos
          const durationMs = Number(finished - started) / 1_000_000
          const outcome = Exit.isSuccess(exit)
            ? 'success'
            : Cause.hasDies(exit.cause)
              ? 'defect'
              : Cause.hasInterruptsOnly(exit.cause)
                ? 'interruption'
                : 'failure'
          // Cancellation can combine with a finalizer defect or typed failure.
          // Only a cause consisting entirely of interrupts is a cancellation outcome.
          const attributes = { operation, outcome }
          const workload =
            Exit.isSuccess(exit) && summarize ? summarize(exit.value) : {}
          yield* Effect.forEach(
            Object.entries(workload),
            ([name, count]) =>
              Number.isFinite(count) && count >= 0
                ? Metric.update(
                    Metric.withAttributes(workloadCount, {
                      operation,
                      workload: name,
                    }),
                    count,
                  )
                : Effect.void,
            { discard: true },
          )
          yield* Metric.update(
            Metric.withAttributes(operationCount, attributes),
            1,
          )
          yield* Metric.update(
            Metric.withAttributes(operationDuration, attributes),
            durationMs,
          )
          const event =
            outcome === 'success' || outcome === 'interruption'
              ? successLevel === 'Debug'
                ? Effect.logDebug('Operation completed')
                : Effect.logInfo('Operation completed')
              : Effect.logError('Operation failed')
          yield* event.pipe(
            Effect.annotateLogs({ ...attributes, durationMs, ...workload }),
          )
        }),
      ),
    )
  }).pipe(Effect.withSpan(operation))
