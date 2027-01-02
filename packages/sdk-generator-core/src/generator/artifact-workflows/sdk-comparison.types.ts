/** Types for `sdk-comparison.ts`. */
import type ts from 'typescript'

/** Generated SDK files by their path in the SDK. */
export type SdkFiles = ReadonlyMap<string, string>

/** Top-level declarations of a resource's files by name. */
export type Declarations = ReadonlyMap<string, ts.Node>
