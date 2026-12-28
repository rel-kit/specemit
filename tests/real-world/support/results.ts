/**
 * Builders of `EntryResult` fixtures for the report tests: an entry whose
 * seven steps all passed, with one step, the input or the smoke call
 * replaced. They produce the same shape `entry.ts` does, without running
 * anything.
 */
import type {
  EntryResult,
  SmokeResult,
  StepFailure,
  StepName,
} from '../../../scripts/validate-real-world/results.types'
import { stepNames } from '../../../scripts/validate-real-world/steps'

/** The MCP tool-limit failure used across the report tests. */
export const toolLimit: StepFailure = {
  tag: 'Cli.TargetFailed',
  code: 'MCP_TOOL_LIMIT',
  message: 'Select at most 500 operations.',
  pointer: '/paths',
}

/**
 * An entry whose steps all passed.
 * @param name - The entry's name.
 * @param smoke - The smoke status; `skipped` by default.
 * @returns The entry result.
 */
export const passing = (
  name: string,
  smoke: SmokeResult['status'] = 'skipped',
): EntryResult => ({
  name,
  group: 'world',
  heavy: false,
  input: { status: 'ok', location: `/cache/${name}.json`, detail: null },
  steps: stepNames.map((step) => ({
    step,
    status: 'ok',
    exitCode: 0,
    durationMs: 1000,
    warnings: 0,
    error: null,
    args: [step],
  })),
  smoke: { status: smoke, durationMs: 0, detail: `smoke ${smoke}` },
})

/**
 * An entry with one failed step.
 * @param name - The entry's name.
 * @param failed - The step that failed.
 * @param error - Its failure.
 * @returns The entry result.
 */
export const failing = (
  name: string,
  failed: StepName,
  error: StepFailure,
): EntryResult => {
  const entry = passing(name)
  return {
    ...entry,
    steps: entry.steps.map((step) =>
      step.step === failed
        ? { ...step, status: 'failed', exitCode: 1, error }
        : step,
    ),
  }
}

/**
 * An entry whose input could not be obtained.
 * @param name - The entry's name.
 * @returns The entry result, every step skipped.
 */
export const withoutInput = (name: string): EntryResult => {
  const entry = passing(name)
  return {
    ...entry,
    input: { status: 'failed', location: 'https://x', detail: 'HTTP 404' },
    steps: entry.steps.map((step) => ({
      ...step,
      status: 'skipped',
      exitCode: null,
    })),
  }
}
