/**
 * Types for selecting a run's presentation: the detected mode and the Prompter
 * and Reporter Layers a run uses. Specs pass their own `SessionLayers`
 * (`Prompter.scripted`, `Reporter.json`) to `runWithSession`.
 */
import type * as FileSystem from 'effect/FileSystem'
import type * as Layer from 'effect/Layer'
import type * as Path from 'effect/Path'
import type { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import type * as Stdio from 'effect/Stdio'
import type { Prompter } from './services/prompter.service'
import type { Reporter } from './services/reporter.service'
import type { GeneratorRuntime } from './targets/generator-runtime'

/** How a run interacts with the user. */
export type RunMode = {
  /** Whether questions may be asked. */
  readonly interactive: boolean
  /** Which Reporter presents the run. */
  readonly output: 'interactive' | 'plain' | 'json'
}

/** The Prompter and Reporter a run uses. */
export type SessionLayers = {
  /** Answers questions. */
  readonly prompter: Layer.Layer<Prompter>
  /** Presents progress, results and failures; may need `Stdio`. */
  readonly reporter: Layer.Layer<Reporter, never, Stdio.Stdio>
  /** Generator Layers; defaults to `GeneratorRuntime.layer`. Specs replace it to simulate a missing compiler. */
  readonly generators?: Layer.Layer<
    GeneratorRuntime,
    never,
    FileSystem.FileSystem | Path.Path | ChildProcessSpawner
  >
}
