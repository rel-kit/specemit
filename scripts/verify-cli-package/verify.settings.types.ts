/** Types for the `VerifySettings` service. */
import type { VerifyOptions } from './verify.config.types'

/** Where the repository is and how the run was configured. */
export interface VerifySettingsShape {
  /** Absolute repository root. */
  readonly repository: string
  /** Absolute folder of the CLI workspace, `packages/cli`. */
  readonly cliPackage: string
  /** Decoded environment options. */
  readonly options: VerifyOptions
}
