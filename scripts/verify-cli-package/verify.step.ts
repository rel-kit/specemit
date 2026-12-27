/**
 * The `step` helper that names every check. A step prints a line when it
 * passes and, when it fails for any reason, turns the failure into a
 * `CheckFailed` carrying the step's name, so the program's final error always
 * says which check failed first. `requireClean` is the common shape: an effect
 * that lists problems must list none.
 */
import * as Console from 'effect/Console'
import * as Duration from 'effect/Duration'
import * as Effect from 'effect/Effect'
import { CheckFailed } from './verify.errors'
import type { VerifyError } from './verify.errors'

/**
 * Run an effect as a named check.
 * @param name - The check's name, printed on success and carried by a failure.
 * @param effect - The work; any `VerifyError` it fails with becomes a `CheckFailed`.
 * @returns The effect's value; fails with `CheckFailed` naming this step.
 */
export const step = <A, E extends VerifyError, R>(
  name: string,
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, CheckFailed, R> =>
  Effect.timed(effect).pipe(
    Effect.mapError((error) =>
      error instanceof CheckFailed
        ? new CheckFailed({ check: name, detail: error.detail })
        : new CheckFailed({ check: name, detail: error.message }),
    ),
    Effect.tap(([elapsed]) =>
      Console.log(
        `  ok   ${name} (${(Duration.toMillis(elapsed) / 1000).toFixed(1)}s)`,
      ),
    ),
    Effect.map(([, value]) => value),
  )

/**
 * Run a check that lists problems and fail when it lists any.
 * @param name - The check's name.
 * @param problems - An effect producing one line per problem; empty means the check passed.
 * @returns Nothing; fails with a `CheckFailed` whose detail is the problem lines.
 */
export const requireClean = <E extends VerifyError, R>(
  name: string,
  problems: Effect.Effect<ReadonlyArray<string>, E, R>,
): Effect.Effect<void, CheckFailed, R> =>
  step(
    name,
    Effect.flatMap(problems, (lines) =>
      lines.length === 0
        ? Effect.void
        : Effect.fail(
            new CheckFailed({ check: name, detail: lines.join('\n') }),
          ),
    ),
  )
