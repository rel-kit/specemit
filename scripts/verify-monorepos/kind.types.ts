/** Types for the run of one kind in `kind.workflow.ts`. */
import type { MonorepoKind } from './kinds.types'
import type { Toolchain } from './toolchain.types'

/** One test project. */
export type ProjectContext = {
  readonly kind: MonorepoKind
  /** Absolute project root. */
  readonly root: string
  /** Its package manager. */
  readonly toolchain: Toolchain
}
