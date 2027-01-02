/** Types for `package-json.merge.ts`. */
import type { JsonValue } from '../json.types'

/** An entry the user's `package.json` has with another value. */
export type PackageJsonDifference = {
  /** Key path, such as `dependencies.zod`. */
  readonly key: string
  /** Value that stays. */
  readonly current: JsonValue
  /** Value the generated code was made for. */
  readonly needed: JsonValue
}

/** A merged `package.json`. */
export type PackageJsonMerge = {
  /** New text of the file. */
  readonly text: string
  /** Entries that stay different from the generated ones. */
  readonly differences: ReadonlyArray<PackageJsonDifference>
  /** Whether a dependency was added, so the package must be installed again. */
  readonly addsDependency: boolean
}
