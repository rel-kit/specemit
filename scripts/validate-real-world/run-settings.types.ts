/** Types for the `RunSettings` service. */
import type { RunFlags } from './flags.types'

/** Where a run reads and writes, and how it was asked to behave. */
export interface RunSettingsShape {
  /** Absolute repository root. */
  readonly repository: string
  /** Absolute `packages/cli`, the folder CLI processes run in. */
  readonly cliPackage: string
  /** Absolute path of the built CLI entry, `packages/cli/dist/bin.js`. */
  readonly cliBin: string
  /** Absolute results folder: cache, outputs, logs and reports. */
  readonly outDir: string
  /** The decoded command-line flags. */
  readonly flags: RunFlags
}
