/**
 * Validates one corpus entry: obtain its input, run the seven CLI steps one
 * after another, then make its smoke call. The steps are strictly sequential
 * on purpose: the machine this runs on cannot hold two CLI processes in
 * memory, and the targets of an entry share one output folder and manifest.
 * Nothing here fails. A missing input marks every step `skipped`, a failing
 * step is recorded and the next one still runs (each target is independent of
 * the others), and the smoke call is made only when the SDK was generated.
 */
import * as Effect from 'effect/Effect'
import type { CorpusEntry } from './corpus.types'
import { InputStore } from './input-store.service'
import type {
  EntryResult,
  InputResult,
  SmokeResult,
  StepResult,
} from './results.types'
import { RunSettings } from './run-settings.service'
import { SmokeCaller } from './smoke.service'
import { SpecemitCli } from './specemit-cli.service'
import { stepNames } from './steps'

/**
 * A smoke result for a call that was not made.
 * @param detail - Why not.
 * @returns The `skipped` result.
 */
const noSmoke = (detail: string): SmokeResult => ({
  status: 'skipped',
  durationMs: 0,
  detail,
})

/**
 * Put an entry's parts together.
 * @param entry - The corpus entry.
 * @param input - Whether its input was obtained.
 * @param steps - Its step results.
 * @param smoke - Its smoke result.
 * @returns The entry's result.
 */
const entryResult = (
  entry: CorpusEntry,
  input: InputResult,
  steps: ReadonlyArray<StepResult>,
  smoke: SmokeResult,
): EntryResult => ({
  name: entry.name,
  group: entry.group,
  heavy: entry.heavy === true,
  input,
  steps,
  smoke,
})

/**
 * The result of an entry whose input could not be obtained.
 * @param entry - The corpus entry.
 * @param detail - Why the input is missing.
 * @returns A result with a failed input and every step skipped.
 */
const withoutInput = (entry: CorpusEntry, detail: string): EntryResult =>
  entryResult(
    entry,
    { status: 'failed', location: entry.url, detail },
    stepNames.map((step) => ({
      step,
      status: 'skipped',
      exitCode: null,
      durationMs: 0,
      warnings: 0,
      error: null,
      args: [],
    })),
    noSmoke('no input'),
  )

/**
 * Make the entry's smoke call when there is one to make.
 * @param entry - The corpus entry.
 * @param steps - Its step results; the call needs a generated SDK.
 * @returns The smoke result; `skipped` when no call is defined, `--no-smoke` is set or the SDK step failed.
 */
const smokeFor = Effect.fn('RealWorld.smokeFor')(function* (
  entry: CorpusEntry,
  steps: ReadonlyArray<StepResult>,
) {
  const settings = yield* RunSettings
  if (entry.smoke === undefined) return noSmoke('no smoke call defined')
  if (!settings.flags.smoke) return noSmoke('--no-smoke')
  const sdk = steps.find((step) => step.step === 'sdk')
  if (sdk?.status !== 'ok') return noSmoke('the sdk step did not pass')
  const smoke = yield* SmokeCaller
  return yield* smoke.call(entry, entry.smoke)
})

/**
 * Run every step of an entry on an obtained input.
 * @param entry - The corpus entry.
 * @param input - The cached file or the URL.
 * @returns The entry's result.
 */
const withInput = Effect.fn('RealWorld.withInput')(function* (
  entry: CorpusEntry,
  input: string,
) {
  const cli = yield* SpecemitCli
  // Sequential by requirement: never two CLI processes at once.
  const steps = yield* Effect.forEach(
    stepNames,
    (step) => cli.runStep({ entry, step, input }),
    { concurrency: 1 },
  )
  const smoke = yield* smokeFor(entry, steps)
  return entryResult(
    entry,
    { status: 'ok', location: input, detail: null },
    steps,
    smoke,
  )
})

/**
 * Validate one corpus entry.
 * @param entry - The entry to run.
 * @returns Its result; never fails. Needs `InputStore`, `SpecemitCli`, `SmokeCaller` and `RunSettings`.
 */
export const runEntry = Effect.fn('RealWorld.runEntry')(function* (
  entry: CorpusEntry,
) {
  const inputs = yield* InputStore
  yield* Effect.logInfo('entry started').pipe(
    Effect.annotateLogs({ entry: entry.name, group: entry.group }),
  )
  return yield* inputs.resolve(entry).pipe(
    Effect.matchEffect({
      onFailure: (error) =>
        Effect.logWarning('input unavailable').pipe(
          Effect.annotateLogs({ entry: entry.name, detail: error.detail }),
          Effect.as(withoutInput(entry, error.detail)),
        ),
      onSuccess: (input) => withInput(entry, input),
    }),
  )
})
