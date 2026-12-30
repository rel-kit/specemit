/**
 * Contracts of the TypeScript compiler domain: file options and state, the
 * foreign adapter, the Effect service with its file handles, and the logging
 * settings of the synchronous facade. Types only; the service, the adapter and
 * the facade implement them in the neighbouring modules.
 */
import type * as Effect from 'effect/Effect'
import type { LogLevel } from 'effect/LogLevel'
import type * as Schema from 'effect/Schema'
import type ts from 'typescript'

import type { CompilerError } from './compiler.errors'
import type { CompilerFileOptions as FileOptionsSchema } from './compiler.schemas'
import type { createNamedImportDeclarations } from './module'

/** Schema-derived file creation options; no output directory is acquired. */
export interface CompilerFileOptions
  extends Schema.Schema.Type<typeof FileOptionsSchema> {}

/** Logging of synchronous facade runs, which cannot inherit it from the calling fiber. */
export interface CompatibilityLogging {
  /** Lowest level that is logged; `None` turns these logs off. */
  readonly minimumLogLevel: LogLevel

  /** `true` writes log lines to stderr, `false` to stdout as Effect does by default. */
  readonly logToStderr: boolean
}

/** A printer request for an authored or parsed TypeScript node. */
export interface PrintNodeOptions {
  /** Node printed against the compiler's empty source file. */
  readonly node: ts.Node

  /** Decode unicode escapes after printing; defaults to false. */
  readonly unescape?: boolean
}

/**
 * TypeScript parsing and printing capabilities substituted together in tests.
 * @remarks Adapters must remain usable for the lifetime of returned file handles; acquisition here owns no external resources.
 */
export interface CompilerAdapter {
  /**
   * Parse the first statement, retaining TypeScript's permissive syntax handling.
   * @param source - Source text; subsequent statements are intentionally ignored.
   * @returns A lazy node result or CompilerError when no statement exists.
   */
  readonly parse: (source: string) => Effect.Effect<ts.Node, CompilerError>

  /**
   * Print a node using the pinned TypeScript factory/printer conventions.
   * @param options - Node and unicode-unescaping policy.
   * @returns Lazy source text or CompilerError for a printer exception.
   */
  readonly print: (
    options: PrintNodeOptions,
  ) => Effect.Effect<string, CompilerError>
}

/** Immutable assembly snapshot; AST node identity is preserved, not cloned. */
export interface CompilerFileState {
  /** Normalized filename, including its extension. */
  readonly name: string

  /** Header lines emitted before imports and body items. */
  readonly headers: readonly string[]

  /** Import nodes emitted in insertion order, including duplicates. */
  readonly imports: readonly ts.Node[]

  /** Body nodes and raw text emitted in insertion order. */
  readonly items: readonly (ts.Node | string)[]
}

/** Invocation-owned file assembly with atomic pure state transitions. */
export interface CompilerFile {
  /**
   * Append body items as one atomic update when executed.
   * @param nodes - Nodes or raw text in emission order.
   * @returns Lazy completion; constructing the effect does not mutate the file.
   */
  readonly add: (...nodes: (ts.Node | string)[]) => Effect.Effect<void>

  /**
   * Append one named import without deduplicating existing imports.
   * @param options - Named imports, aliases, type-only flags and module identity.
   * @returns Lazy completion; invalid trusted AST factory input remains a defect.
   */
  readonly addImport: (
    options: Parameters<typeof createNamedImportDeclarations>[0],
  ) => Effect.Effect<void>

  /**
   * Read the established filename, optionally omitting its last extension.
   * @param withExtension - Include the extension; defaults to true.
   * @returns The lazy filename result without filesystem access.
   */
  readonly getName: (withExtension?: boolean) => Effect.Effect<string>

  /**
   * Check whether the body is empty, ignoring headers and imports.
   * @returns The lazy emptiness result.
   */
  readonly isEmpty: () => Effect.Effect<boolean>

  /**
   * Remove only the last body item; an empty body stays empty.
   * @returns Lazy completion after the atomic update.
   */
  readonly removeNode: () => Effect.Effect<void>

  /**
   * Render a single assembly snapshot in header/import/body order.
   * @param separator - Separator between groups and body items; defaults to newline.
   * @returns Lazy source text or CompilerError; failure/interruption never changes file state.
   * @remarks Printing is sequential and yields between batches. One TypeScript printer call is synchronous.
   */
  readonly render: (separator?: string) => Effect.Effect<string, CompilerError>
}

/** Compiler domain surface; handles retain their adapter without a global runtime. */
export interface CompilerServiceShape extends CompilerAdapter {
  /**
   * Allocate an independent assembly handle after validating its options.
   * @param options - Unknown options decoded with CompilerFileOptions.
   * @returns A lazy file handle or CompilerError; each execution allocates fresh state.
   * @remarks Handles own only memory and may outlive Layer acquisition; no resources or background fibers are started.
   */
  readonly createFile: (
    options: unknown,
  ) => Effect.Effect<CompilerFile, CompilerError>
}
