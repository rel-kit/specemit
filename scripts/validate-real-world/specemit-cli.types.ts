/** Types for the `SpecemitCli` service. */
import type * as Effect from 'effect/Effect'
import type * as FileSystem from 'effect/FileSystem'
import type { CommandRunnerShape } from '../verify-cli-package/command-runner.types'
import type { RunSettingsShape } from './run-settings.types'
import type { CorpusEntry } from './corpus.types'
import type { StepName, StepResult } from './results.types'

/** One step to run for one entry. */
export interface StepRequest {
  readonly entry: CorpusEntry
  readonly step: StepName
  /** The cached input file, or the URL for a `fetch: "url"` entry. */
  readonly input: string
}

/** What the service's operations work with, captured once when the Layer is built. */
export interface SpecemitCliDeps {
  readonly settings: RunSettingsShape
  readonly runner: CommandRunnerShape
  readonly fs: FileSystem.FileSystem
  /** Absolute folder of the kept step output, `<out>/logs`. */
  readonly logs: string
}

/** Runs the built CLI. */
export interface SpecemitCliShape {
  /**
   * Run one CLI step to its end and record what happened.
   * @param request - The entry, the step and the input.
   * @returns The step's result. A failing, crashing or timed-out CLI is a `failed` result, never an Effect failure.
   * @remarks One process at a time: the effect completes only after the child and its process group have exited, including after a timeout.
   */
  readonly runStep: (request: StepRequest) => Effect.Effect<StepResult>

  /**
   * The folder all targets of an entry are written to.
   * @param entry - The corpus entry.
   * @returns `<out>/out/<name>`, absolute.
   */
  readonly outputDir: (entry: CorpusEntry) => string
}
