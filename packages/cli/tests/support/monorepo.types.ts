/** Types for the monorepo layout spec support in `monorepo.ts`. */
import type { JsonRecord } from '../../src/json.types'
import type { RepositoryFiles } from './workspace.types'

/** What a layout spec changes in the sample repository. */
export type MonorepoParts = {
  /** Package manager named in the root `package.json`; Bun by default. */
  readonly packageManager?: string
  /** Keys merged over the default configuration. */
  readonly config?: JsonRecord
  /** Files added to or replaced in the repository. */
  readonly files?: RepositoryFiles
}
