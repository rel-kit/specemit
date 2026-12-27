import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import ts from 'typescript'

import { CompilerError } from '../../src/generator/compiler/compiler.errors'
import { CompilerService } from '../../src/generator/compiler/compiler.service'
import type { CompilerAdapter } from '../../src/generator/compiler/compiler.types'

/**
 * Build a deterministic test adapter with an isolated TypeScript printer.
 * @returns Syntax capabilities backed by a fresh printer and empty source context.
 * @remarks The same syntax semantics are exercised at the actual TypeScript boundary; controlled tests replace this adapter to inject failures or cancellation.
 */
const createTestAdapter = (): CompilerAdapter => {
  const printer = ts.createPrinter({ newLine: ts.NewLineKind.LineFeed })
  const context = ts.createSourceFile(
    '',
    '',
    ts.ScriptTarget.ES2015,
    undefined,
    ts.ScriptKind.TS,
  )
  return {
    /**
     * Parse the first statement with the live adapter's permissive syntax policy.
     * @param source - Complete input text; later statements are intentionally ignored.
     * @returns Lazy first statement or the established typed empty-source failure.
     */
    parse: (source) =>
      Effect.try({
        /** Parse using a fresh source context.
         * @returns The first statement; throws when no statement exists.
         */
        try: () => {
          const file = ts.createSourceFile(
            '',
            source,
            ts.ScriptTarget.ES2015,
            undefined,
            ts.ScriptKind.TS,
          )
          const [statement] = file.statements
          if (!statement)
            throw new Error(
              'Expected TypeScript source to contain a statement.',
            )
          return statement
        },
        /**
         * Classify the test parser's exception through the public error contract.
         * @param cause - Original parser exception.
         * @returns The typed parser failure without input text.
         */
        catch: (cause) =>
          new CompilerError({
            operation: 'parse',
            message: 'Unable to parse a TypeScript statement.',
            cause,
          }),
      }),
    /**
     * Print against the isolated context, retaining unicode-unescaping policy.
     * @param options - Trusted node and optional unicode decoding.
     * @returns Lazy text or the established typed printer failure.
     */
    print: (options) =>
      Effect.try({
        /** Print and optionally decode unicode escapes.
         * @returns Source text from the isolated TypeScript printer.
         */
        try: () => {
          const source = printer.printNode(
            ts.EmitHint.Unspecified,
            options.node,
            context,
          )
          return options.unescape
            ? source.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) =>
                String.fromCharCode(Number.parseInt(hex, 16)),
              )
            : source
        },
        /**
         * Classify the test printer's exception through the public error contract.
         * @param cause - Original printer exception.
         * @returns The typed printer failure without node data.
         */
        catch: (cause) =>
          new CompilerError({
            operation: 'print',
            message: 'Unable to print a TypeScript node.',
            cause,
          }),
      }),
  }
}

/**
 * Supply an isolated deterministic adapter through the same compiler contract.
 * @param adapter - Optional scripted boundary for failure/interruption cases.
 * @returns A fresh test Layer with no global mocks or shared printer state.
 */
export const compilerTestLayer = (
  adapter?: CompilerAdapter,
): Layer.Layer<CompilerService> =>
  Layer.effect(
    CompilerService,
    Effect.gen(function* () {
      return yield* CompilerService.make(adapter ?? createTestAdapter())
    }),
  )
