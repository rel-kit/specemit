/** Types for the workspace spec support in `workspace.ts` and `workspace-info.ts`. */
import type { JsonRecord } from '../../src/json.types'

/** A repository's files by path; an object stands for a JSON file. */
export type RepositoryFiles = Readonly<Record<string, string | JsonRecord>>

/** The parts of a workspace a name spec sets. */
export type WorkspaceParts = {
  /** Name in the root `package.json`; left out for a root without one. */
  readonly rootName?: string
  /** Name of the root folder; defaults to `repository`. */
  readonly rootFolder?: string
  /** Member package names, in folder order. */
  readonly members?: ReadonlyArray<string>
  /** Folder that holds the packages; defaults to `packages`. */
  readonly packagesFolder?: string
}
