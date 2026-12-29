/**
 * Regression for the logger a generated client reports a mismatching
 * response to, now that reporting is the default (`validateResponses:
 * 'warn'`). The client used to copy the logger's own properties, so a logger
 * whose methods live on a prototype or read `this` (a class, pino, winston)
 * lost `warn` and every mismatching response rejected with a TypeError.
 *
 * A generated client is run against a stubbed `fetch` whose body violates the
 * contract. It must resolve with the body whatever the logger is: a class
 * instance receives the report with its `this` intact, a logger without
 * `warn` leaves the report to `console.warn`, and a logger that throws is
 * ignored.
 */
import { expect, it, vi } from '@effect/vitest'
import * as Effect from 'effect/Effect'
import {
  listPets,
  raw,
  transport,
  withSdk,
} from './response-validation-harness'

/** A logger shaped like pino or winston: methods on the prototype, state on `this`. */
class ClassLogger {
  /** Messages received by `warn`. */
  readonly warnings: string[] = []

  /** Ignores debug output. */
  debug(): void {}

  /** Ignores errors. */
  error(): void {}

  /** Ignores information. */
  info(): void {}

  /**
   * Record a warning on the instance.
   * @param message - Text the client reports.
   */
  warn(message: string): void {
    this.warnings.push(message)
  }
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
  'reports to a class logger with its this intact',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const logger = new ClassLogger()
        expect(yield* listPets(sdk, { ...transport, logger })).toEqual(raw)
        expect(logger.warnings).toHaveLength(1)
        expect(logger.warnings[0]).toContain(
          'Response validation failed for listPets',
        )
      }),
    ),
  60_000,
)

it.live(
  'falls back to console.warn when the logger has no warn',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const consoleWarn = yield* spyOnConsoleWarn
        const logger = { error: () => undefined }
        expect(yield* listPets(sdk, { ...transport, logger })).toEqual(raw)
        expect(consoleWarn).toHaveBeenCalledTimes(1)
        expect(consoleWarn.mock.calls[0]?.[0]).toContain('listPets: 1 issue')
      }).pipe(Effect.scoped),
    ),
  60_000,
)

it.live(
  'returns the body when the logger throws',
  () =>
    withSdk((sdk) =>
      Effect.gen(function* () {
        const logger = {
          warn: () => {
            throw new Error('log transport is down')
          },
        }
        expect(yield* listPets(sdk, { ...transport, logger })).toEqual(raw)
      }),
    ),
  60_000,
)
