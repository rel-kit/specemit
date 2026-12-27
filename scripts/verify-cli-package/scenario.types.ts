/** Types for the per-runtime, per-specification scenario. */
import type { TreeSnapshot } from './output-tree.types'
import type { Fixture, RuntimeName } from './verify.types'

/** What one scenario produced, kept for the cross-runtime comparison. */
export interface ScenarioResult {
  /** The runtime that launched the CLI. */
  readonly runtime: RuntimeName
  /** The specification that was generated. */
  readonly fixture: Fixture
  /** Every file of the output folder after the first run. */
  readonly snapshot: TreeSnapshot
}

/** The totals the program prints at the end. */
export interface VerifySummary {
  /** The packed package as `name@version`. */
  readonly packageId: string
  /** Number of files in the tarball. */
  readonly tarballFiles: number
  /** Tarball size in bytes. */
  readonly tarballBytes: number
  /** Output files compared and hash-checked, over every runtime and specification. */
  readonly outputFiles: number
  /** Number of scenarios run (runtimes × specifications). */
  readonly scenarios: number
}
