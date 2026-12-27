/**
 * Owns parsing, printing and in-memory file assembly. Pure AST factories remain
 * leaves; this service validates creation options and owns ordered workflows.
 * File transitions are atomic Ref updates. Rendering snapshots the arrays before
 * yielding, so concurrent appends affect the next render only. AST nodes are
 * retained by identity and must not be mutated during rendering.
 * @see The checked usage in `examples/compiler.ts` and behavioral tests in `tests/compiler/`.
 */
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Ref from 'effect/Ref'
import * as Schema from 'effect/Schema'

import { CompilerError } from './compiler.errors'
import { CompilerFileOptions } from './compiler.schemas'
import { typeScriptCompilerAdapter } from './compiler-syntax'
import type {
  CompilerAdapter,
  CompilerFile,
  CompilerFileState,
  CompilerServiceShape,
  PrintNodeOptions,
} from './compiler.types'
import { createNamedImportDeclarations } from './module'

/**
 * Remove the last filename extension using the existing alphanumeric rule.
 * @param filename - Filename whose last extension is omitted.
 * @returns The unchanged name when it has no recognized extension.
 */
const withoutExtension = (filename: string): string =>
  filename.replace(/\.[0-9a-z]+$/i, '')

/**
 * Insert `.gen` unless the supplied filename contains `index` anywhere.
 * @param filename - Requested filename, including any existing extension.
 * @returns The legacy normalized filename; the substring rule is intentional.
 */
const generatedName = (filename: string): string => {
  if (filename.includes('index')) return filename
  const name = withoutExtension(filename)
  const extension = filename.slice(name.length + 1)
  return [name, 'gen', extension].filter(Boolean).join('.')
}

/**
 * Lazily access the compiler domain through its live or substituted Layer.
 * @remarks No filesystem, worker or environment capabilities are required. Each file owns independent memory.
 * @example
 * ```ts
 * import { Effect } from 'effect'
 * import { CompilerService } from './compiler.service'
 * const program = Effect.gen(function* () {
 *   const compiler = yield* CompilerService
 *   const file = yield* compiler.createFile({ dir: '', name: 'types.ts' })
 *   yield* file.add('export type PetId = string;')
 *   return yield* file.render()
 * }).pipe(Effect.provide(CompilerService.layer))
 * const source = await Effect.runPromise(program)
 * ```
 */
export class CompilerService extends Context.Service<
  CompilerService,
  CompilerServiceShape
>()('@specemit/sdk-generator/CompilerService') {
  /**
   * Acquire one compiler implementation, retaining the chosen adapter for its handles.
   * @param adapter - TypeScript boundary or a deterministic substitute; defaults to the pinned TypeScript implementation.
   * @returns Lazy service acquisition; constructing it allocates no file state.
   */
  static make(
    adapter: CompilerAdapter = typeScriptCompilerAdapter,
  ): Effect.Effect<CompilerServiceShape> {
    return Effect.gen(function* () {
      /**
       * Parse one source statement with source-size diagnostics only.
       * @param source - Complete source text; subsequent statements remain ignored.
       * @returns Lazy first node or CompilerError; adapter defects/interruption propagate unchanged.
       */
      const parse = Effect.fn('compiler.parse')(
        function* (source: string) {
          return yield* adapter.parse(source)
        },
        (program, source) =>
          observeOperation('compiler.parse', program, 'Debug', () => ({
            sourceCharacters: source.length,
          })),
      )

      /**
       * Print one node without logging its content or identity.
       * @param options - Trusted node and unicode-unescaping policy.
       * @returns Lazy source text or CompilerError; the node is never changed.
       */
      const print = Effect.fn('compiler.print')(
        function* (options: PrintNodeOptions) {
          return yield* adapter.print(options)
        },
        (program) =>
          observeOperation('compiler.print', program, 'Debug', (source) => ({
            characters: source.length,
            nodes: 1,
          })),
      )

      /**
       * Validate options and allocate independent state for an assembly handle.
       * @param options - File identity/header options; decoding occurs only on execution.
       * @returns Lazy handle or CompilerError for invalid options; memory belongs to the handle.
       */
      const createFile = Effect.fn('compiler.createFile')(
        function* (options: unknown) {
          const decoded = yield* Schema.decodeUnknownEffect(
            CompilerFileOptions,
          )(options).pipe(
            Effect.mapError(
              (cause) =>
                new CompilerError({
                  operation: 'createFile',
                  message: 'Invalid TypeScript file options.',
                  cause,
                }),
            ),
          )
          const state = yield* Ref.make<CompilerFileState>({
            name: generatedName(decoded.name),
            headers:
              decoded.header === false
                ? []
                : ['// This file is auto-generated by @specemit/sdk-generator'],
            imports: [],
            items: [],
          })

          const file: CompilerFile = {
            /**
             * Append all supplied items in a single state transition.
             * @param nodes - Nodes/raw text in caller order.
             * @returns Lazy completion with no state change before execution.
             */
            add: Effect.fn('compiler.file.add')(
              function* (...nodes) {
                yield* Ref.update(state, (current) => ({
                  ...current,
                  items: [...current.items, ...nodes],
                }))
              },
              (program) =>
                observeOperation('compiler.file.add', program, 'Debug'),
            ),

            /**
             * Construct and append a named import before committing the update.
             * @param options - Module, aliases and type-only import flags.
             * @returns Lazy completion; a factory defect leaves state unchanged.
             */
            addImport: Effect.fn('compiler.file.addImport')(
              function* (options) {
                const node = yield* Effect.sync(() =>
                  createNamedImportDeclarations(options),
                )
                yield* Ref.update(state, (current) => ({
                  ...current,
                  imports: [...current.imports, node],
                }))
              },
              (program) =>
                observeOperation('compiler.file.addImport', program, 'Debug'),
            ),

            /**
             * Read the normalized filename from the handle.
             * @param withExtension - Whether to include the last extension; defaults to true.
             * @returns Lazy filename without filesystem access.
             */
            getName: Effect.fn('compiler.file.getName')(
              function* (withExtension = true) {
                const current = yield* Ref.get(state)
                return withExtension
                  ? current.name
                  : withoutExtension(current.name)
              },
              (program) =>
                observeOperation('compiler.file.getName', program, 'Debug'),
            ),

            /** Check body emptiness independently of imports and headers.
             * @returns Lazy true when no body items remain.
             */
            isEmpty: Effect.fn('compiler.file.isEmpty')(
              function* () {
                return (yield* Ref.get(state)).items.length === 0
              },
              (program) =>
                observeOperation('compiler.file.isEmpty', program, 'Debug'),
            ),

            /** Remove the last body item without removing headers/imports.
             * @returns Lazy completion; an empty body remains empty.
             */
            removeNode: Effect.fn('compiler.file.removeNode')(
              function* () {
                yield* Ref.update(state, (current) => ({
                  ...current,
                  items: current.items.slice(0, -1),
                }))
              },
              (program) =>
                observeOperation('compiler.file.removeNode', program, 'Debug'),
            ),

            /**
             * Print one snapshot, preserving group boundaries and insertion order.
             * @param separator - Group/body delimiter; imports and headers still use newlines.
             * @returns Lazy text or CompilerError; failed/interrupted renders leave the assembly unchanged.
             */
            render: Effect.fn('compiler.file.render')(
              function* (separator = '\n') {
                const snapshot = yield* Ref.get(state)
                // Keep the whole snapshot before yielding; interleaved writes must
                // never mix old imports with a later body in the same render.
                const imports = yield* Effect.forEach(
                  snapshot.imports,
                  (node, index) =>
                    adapter
                      .print({ node })
                      .pipe(
                        Effect.tap(() =>
                          index % 64 === 63 ? Effect.yieldNow : Effect.void,
                        ),
                      ),
                )
                const items = yield* Effect.forEach(
                  snapshot.items,
                  (node, index) =>
                    (typeof node === 'string'
                      ? Effect.succeed(node)
                      : adapter.print({ node, unescape: true })
                    ).pipe(
                      Effect.tap(() =>
                        index % 64 === 63 ? Effect.yieldNow : Effect.void,
                      ),
                    ),
                )
                const groups = [
                  ...(snapshot.headers.length
                    ? [snapshot.headers.join('\n')]
                    : []),
                  ...(imports.length ? [imports.join('\n')] : []),
                  ...items,
                ]
                yield* Effect.annotateCurrentSpan({
                  imports: imports.length,
                  items: items.length,
                })
                return {
                  source: groups.join(separator),
                  imports: imports.length,
                  items: items.length,
                }
              },
              (program) =>
                observeOperation(
                  'compiler.file.render',
                  program,
                  'Info',
                  (output) => ({
                    characters: output.source.length,
                    imports: output.imports,
                    items: output.items,
                  }),
                ).pipe(Effect.map((output) => output.source)),
            ),
          }
          return file
        },
        (program) =>
          observeOperation('compiler.createFile', program, 'Debug', () => ({
            files: 1,
          })),
      )

      return CompilerService.of({ parse, print, createFile })
    })
  }

  /** Live stateless compiler acquisition; build once per owning Effect runtime. */
  static readonly layer = Layer.effect(this, this.make())
}
