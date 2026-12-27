import type ts from 'typescript'

import {
  getCompatibilityCompiler,
  runCompilerSync,
} from './compiler.compatibility'
import type { CompilerFile, CompilerFileOptions } from './compiler.types'
import type { createNamedImportDeclarations } from './module'

/**
 * Synchronous compatibility boundary over the Effect-owned assembly handle.
 * @remarks All transitions and rendering delegate to CompilerService. Effect callers use createFile and render directly.
 * @see CompilerService's checked example in `examples/compiler.ts`.
 */
export class TypeScriptFile {
  /** Independent Effect-owned assembly, with no filesystem resource lifetime. */
  private readonly file: CompilerFile

  /**
   * Allocate a file while preserving filename/header behavior.
   * @param options - Requested directory, filename and optional header policy.
   * @returns An initialized synchronous compatibility instance.
   */
  constructor(options: CompilerFileOptions) {
    this.file = runCompilerSync(getCompatibilityCompiler().createFile(options))
  }

  /**
   * Append nodes/raw text immediately at the synchronous boundary.
   * @param nodes - Body items in caller order.
   * @returns Completion after the atomic assembly update.
   */
  add(...nodes: (ts.Node | string)[]): void {
    runCompilerSync(this.file.add(...nodes))
  }

  /**
   * Append a named import without deduplication.
   * @param params - Named imports, aliases, type flags and module identity.
   * @returns Completion after the atomic import update.
   */
  addImport(...params: Parameters<typeof createNamedImportDeclarations>): void {
    runCompilerSync(this.file.addImport(...params))
  }

  /**
   * Return the established normalized filename.
   * @param withExtension - Include its extension; defaults to true.
   * @returns Filename with or without its last extension.
   */
  getName(withExtension = true): string {
    return runCompilerSync(this.file.getName(withExtension))
  }

  /** Check body emptiness, ignoring imports and headers.
   * @returns True when no body items remain.
   */
  isEmpty(): boolean {
    return runCompilerSync(this.file.isEmpty())
  }

  /** Remove the last body item without changing imports or headers.
   * @returns Completion after the update; an empty body stays empty.
   */
  removeNode(): void {
    runCompilerSync(this.file.removeNode())
  }

  /**
   * Render immediately using the legacy header/import/body grouping.
   * @param seperator - Group/body delimiter; spelling retained for compatibility.
   * @returns Generated source text with body unicode escapes decoded.
   * @throws The original TypeScript printer exception when a node cannot be printed.
   */
  toString(seperator = '\n'): string {
    return runCompilerSync(this.file.render(seperator))
  }
}
