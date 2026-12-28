/**
 * Types for `generated-names-harness.ts`, which reads the names a generated
 * SDK declares and imports so the naming specs can compare them.
 */

/** One generated file: its path relative to the SDK root and its text. */
export interface GeneratedFile {
  /** POSIX path relative to the SDK root, for example `types/tree.ts`. */
  readonly path: string

  /** Complete file text as the generator produced it. */
  readonly content: string
}

/** One name a file takes from another generated file. */
export interface ModuleReference {
  /** Imported or re-exported identifier. */
  readonly name: string

  /** Path of the generated file the module specifier resolves to. */
  readonly target: string
}
