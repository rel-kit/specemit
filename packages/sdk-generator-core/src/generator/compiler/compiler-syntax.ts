import * as Effect from 'effect/Effect'
import ts from 'typescript'

import { CompilerError } from './compiler.errors'
import type { CompilerAdapter, PrintNodeOptions } from './compiler.types'

/** Construct a parse context with the existing ES2015/TypeScript settings.
 * @param source - Complete input text; parent pointers remain disabled.
 * @returns The TypeScript source file used for parsing or printer context.
 */
const sourceFile = (source: string) =>
  ts.createSourceFile(
    '',
    source,
    ts.ScriptTarget.ES2015,
    undefined,
    ts.ScriptKind.TS,
  )

/** Shared stateless printer; individual file assembly state lives in its own Ref. */
const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed })

/** Empty source context preserves the established synthetic-node printer behavior. */
const blankSourceFile = sourceFile('')

/**
 * Print using the established unicode policy without validating generated syntax.
 * @param options - Trusted node and optional unicode decoding.
 * @returns Printed text; a TypeScript printer exception is translated by the adapter.
 */
export const printTypeScriptNode = ({
  node,
  unescape = false,
}: PrintNodeOptions): string => {
  const result = printer.printNode(
    ts.EmitHint.Unspecified,
    node,
    blankSourceFile,
  )
  if (!unescape) return result
  return result.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
    String.fromCharCode(Number.parseInt(hex, 16)),
  )
}

/** Live TypeScript boundary; the compiler service owns operation instrumentation. */
export const typeScriptCompilerAdapter: CompilerAdapter = {
  /**
   * Lazily parse the first statement without rejecting recoverable syntax diagnostics.
   * @param source - Complete input text; only the first statement is returned.
   * @returns The first node or CompilerError wrapping the established empty-source error.
   */
  parse: (source) =>
    Effect.try({
      /**
       * Run the synchronous parser while retaining its first-statement policy.
       * @returns The first statement; throws when the source has none.
       */
      try: () => {
        const [statement] = sourceFile(source).statements
        if (!statement)
          throw new Error('Expected TypeScript source to contain a statement.')
        return statement
      },
      /**
       * Translate a parser boundary exception without logging source data.
       * @param cause - Original exception retained for the synchronous adapter.
       * @returns The typed parser failure.
       */
      catch: (cause) =>
        new CompilerError({
          operation: 'parse',
          message: 'Unable to parse a TypeScript statement.',
          cause,
        }),
    }),

  /**
   * Lazily print one node, translating only the synchronous TypeScript boundary.
   * @param options - Trusted node and optional unicode decoding.
   * @returns Printed text or CompilerError with the original printer exception.
   */
  print: (options) =>
    Effect.try({
      /** Execute the synchronous TypeScript printer.
       * @returns Printed text; a printer exception is translated by the catch branch.
       */
      try: () => printTypeScriptNode(options),
      /**
       * Translate a printer boundary exception without exposing node contents.
       * @param cause - Original TypeScript printer exception.
       * @returns The typed printer failure.
       */
      catch: (cause) =>
        new CompilerError({
          operation: 'print',
          message: 'Unable to print a TypeScript node.',
          cause,
        }),
    }),
}
