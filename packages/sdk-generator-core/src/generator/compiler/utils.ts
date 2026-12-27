export type { ImportExportItemObject, Comments } from './utils.types'
import ts from 'typescript'

import {
  getCompatibilityCompiler,
  runCompilerSync,
} from './compiler.compatibility'
import type { PrintNodeOptions } from './compiler.types'

export { ots, isType, addLeadingJSDocComment } from './compiler.utils'

/**
 * Print at the synchronous compatibility boundary using the compiler service.
 * @param options - Node and unicode-unescaping policy.
 * @returns Printed source text with the existing printer settings.
 * @throws The original TypeScript printer exception if the node cannot be printed.
 * @see CompilerService's checked Effect usage in `examples/compiler.ts`.
 */
export function tsNodeToString(options: PrintNodeOptions): string {
  return runCompilerSync(getCompatibilityCompiler().print(options))
}

/**
 * Parse the first source statement at the synchronous compatibility boundary.
 * @param value - Source text; subsequent statements and syntax diagnostics are retained as before.
 * @returns The first parsed statement.
 * @throws Error when the source contains no statement.
 * @see CompilerService's checked Effect usage in `examples/compiler.ts`.
 */
export function stringToTsNodes(value: string): ts.Node {
  return runCompilerSync(getCompatibilityCompiler().parse(value))
}
