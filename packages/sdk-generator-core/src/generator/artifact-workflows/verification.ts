/**
 * Static TypeScript verification of generated projects. `makeVerificationLive`
 * writes the files to a scoped temporary directory, links the pinned compiler
 * and type packages, runs `tsc --noEmit` in a child process and maps every
 * outcome to `ArtifactWorkflowError`. The file system and process spawner come
 * from the caller's `GeneratorPlatform` (Bun by default); the scope removes the
 * directory after the child process is finalized. The compiler's time limit
 * scales with the output size and both it and the compiler heap can be set
 * from the environment (`verification-limit.ts`); reaching either limit is
 * reported as an incomplete verification, not as a type error.
 */
import { createRequire } from 'node:module'
import path from 'node:path'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Stream from 'effect/Stream'
import * as ChildProcess from 'effect/process/ChildProcess'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { resolveDependencyRoot } from '@specemit/sdk-generator-shared/dependencies.node'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { validateArtifactPaths } from '@specemit/sdk-generator-shared/generator/artifact-workflows/archive-limits'
import {
  ArtifactWorkflowError,
  workflowFailure,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { BunGeneratorPlatform } from '../effect-core/GeneratorPlatform.bun'
import {
  compilerMemoryArguments,
  compilerRanOutOfMemory,
  readVerificationSettings,
  verificationLimit,
  verificationOutOfMemory,
  verificationTimedOut,
} from './verification-limit'
import {
  batchedCheckLimit,
  batchedCheckRunner,
  batchedCheckRunnerFile,
  needsBatchedCheck,
} from './verification-batched'
import type { GeneratorPlatform } from '../effect-core/GeneratorPlatform.types'

/**
 * Supply static verification without installing dependencies or running generated application code.
 * @param dependencies - Owner-resolved runtime dependency directories; empty for ordinary core clients.
 * @param platform - File-system and process services used for the temporary project and compiler child; defaults to Bun.
 * @returns A scoped compiler Layer that finalizes child processes before removing temporary files.
 */
export const makeVerificationLive = (
  dependencies: () => Readonly<Record<string, string>> = () => ({}),
  platform: GeneratorPlatform = BunGeneratorPlatform,
) =>
  Layer.effect(
    VerificationService,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const spawner = yield* ChildProcessSpawner
      const require = createRequire(import.meta.url)
      const settings = yield* readVerificationSettings
      const roots = yield* Effect.try({
        /**
         * Run the boundary operation so the owning Effect can translate its exception or rejection.
         * @returns The `{ typescript: string; 'bun-types': string; '@types/node': string; }` result.
         */
        try: () => ({
          typescript: resolveDependencyRoot('typescript', import.meta.url),
          'bun-types': resolveDependencyRoot('bun-types', import.meta.url),
          '@types/node': resolveDependencyRoot('@types/node', import.meta.url),
          ...dependencies(),
        }),
        /**
         * Translate the external failure into the owning domain’s typed error while retaining its cause.
         * @returns The `ArtifactWorkflowError` result.
         */
        catch: () =>
          workflowFailure(
            'MCP_TYPECHECK_UNAVAILABLE',
            'verify',
            'Pinned TypeScript verification runtime is unavailable.',
            undefined,
            500,
          ),
      })
      return VerificationService.of({
        /**
         * Verify for SDK generation.
         * @param files - Generated files in manifest order, with their logical paths and exact contents.
         * @returns A lazy `Effect.Effect<undefined, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
         */
        verify: Effect.fn('project.verify')((files: readonly ArtifactFile[]) =>
          observeOperation(
            'project.verify',
            Effect.scoped(
              Effect.gen(function* () {
                yield* Effect.try({
                  /**
                   * Run the boundary operation so the owning Effect can translate its exception or rejection.
                   * @returns Completion after the synchronous state change or validation.
                   */
                  // Paths only: the project is written to a temporary folder, not zipped.
                  try: () => validateArtifactPaths(files),

                  /**
                   * Translate the external failure into the owning domain’s typed error while retaining its cause.
                   * @param cause - Original failure value retained for typed recovery and diagnostics.
                   * @returns The `ArtifactWorkflowError` result.
                   */
                  catch: (cause) =>
                    cause instanceof ArtifactWorkflowError
                      ? cause
                      : workflowFailure(
                          'MCP_TYPECHECK_FAILED',
                          'verify',
                          'Invalid generated project paths.',
                        ),
                })
                const directory = yield* fs.makeTempDirectoryScoped({
                  prefix: 'specemit-mcp-typecheck-',
                })
                yield* Effect.forEach(
                  files,
                  (file) =>
                    Effect.gen(function* () {
                      const filename = path.join(directory, file.path)
                      yield* fs.makeDirectory(path.dirname(filename), {
                        recursive: true,
                      })
                      yield* fs.writeFileString(filename, file.content)
                    }),
                  { discard: true },
                )
                const modules = path.join(directory, 'node_modules')
                // The files may bring a package of their own, such as the SDK an MCP package uses.
                yield* fs.makeDirectory(modules, { recursive: true })
                yield* Effect.forEach(
                  Object.entries(roots),
                  ([name, source]) =>
                    Effect.gen(function* () {
                      const target = path.join(modules, name)
                      yield* fs.makeDirectory(path.dirname(target), {
                        recursive: true,
                      })
                      yield* fs.symlink(source, target)
                    }),
                  { discard: true },
                )
                const sized = verificationLimit(files, settings)
                // Very large projects are checked a batch at a time so memory stays bounded.
                const batched = needsBatchedCheck(sized)
                const limit = batched ? batchedCheckLimit(sized) : sized
                const runner = path.join(directory, batchedCheckRunnerFile)
                if (batched)
                  yield* fs.writeFileString(runner, batchedCheckRunner)
                // Fixed arguments and environment. The spawner owns process groups and escalation on scope closure.
                const child = yield* spawner.spawn(
                  ChildProcess.make(
                    'node',
                    batched
                      ? [...compilerMemoryArguments(settings), runner]
                      : [
                          ...compilerMemoryArguments(settings),
                          require.resolve('typescript/bin/tsc'),
                          '--noEmit',
                          '--project',
                          path.join(directory, 'tsconfig.json'),
                        ],
                    {
                      cwd: directory,
                      env: {
                        PATH: process.env.PATH,
                        LANG: 'C.UTF-8',
                        NODE_ENV: 'production',
                      },
                      stdin: 'ignore',
                      stdout: 'pipe',
                      stderr: 'pipe',
                      killSignal: 'SIGKILL',
                    },
                  ),
                )

                /**
                 * Output for SDK generation.
                 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
                 */
                const output = Stream.runFoldEffect(
                  child.all,
                  () => ({ bytes: 0, text: '' }),
                  (state, chunk) => {
                    const bytes = state.bytes + chunk.byteLength
                    return bytes > 64 * 1024
                      ? Effect.fail(
                          workflowFailure(
                            'MCP_TYPECHECK_INTERRUPTED',
                            'verify',
                            'Verification did not complete: the compiler printed more than 64 KB of output and was stopped.',
                            undefined,
                            504,
                          ),
                        )
                      : Effect.succeed({
                          bytes,
                          text:
                            state.text + Buffer.from(chunk).toString('utf8'),
                        })
                  },
                )
                // A compiler killed by a signal (V8 aborts when its heap is full) has no exit code; its output still says why.
                const exitCode = child.exitCode.pipe(
                  Effect.map(Number),
                  Effect.orElseSucceed(() => -1),
                )
                const [code, captured] = yield* Effect.all([exitCode, output], {
                  concurrency: 'unbounded',
                }).pipe(
                  Effect.timeoutOrElse({
                    duration: limit.duration,
                    /**
                     * Produce the domain failure associated with an elapsed operation deadline.
                     * @returns A lazy `Effect.Effect<never, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
                     */
                    orElse: () => Effect.fail(verificationTimedOut(limit)),
                  }),
                )
                if (Number(code) !== 0) {
                  if (compilerRanOutOfMemory(captured.text))
                    return yield* Effect.fail(verificationOutOfMemory(limit))
                  /**
                   * Compiler codes for SDK generation.
                   */
                  const compilerCodes = [
                    ...captured.text.matchAll(
                      /([\w./-]+\.ts)\((\d+),(\d+)\): error (TS\d+):/g,
                    ),
                  ].map(
                    (match) =>
                      `${path.basename(match[1]!)}:${match[2]} ${match[4]}`,
                  )
                  return yield* Effect.fail(
                    workflowFailure(
                      'MCP_TYPECHECK_FAILED',
                      'verify',
                      `Generated project did not pass strict TypeScript verification. ${[
                        [...new Set(compilerCodes)].slice(0, 20).join('; '),
                        captured.text
                          .replaceAll(directory, '<generated>')
                          .trim()
                          .slice(0, 4000),
                      ]
                        .filter(Boolean)
                        .join('\n')}`,
                    ),
                  )
                }
              }),
            ).pipe(
              Effect.mapError((cause) =>
                cause instanceof ArtifactWorkflowError
                  ? cause
                  : workflowFailure(
                      'MCP_TYPECHECK_UNAVAILABLE',
                      'verify',
                      'Pinned TypeScript verification runtime is unavailable.',
                      undefined,
                      500,
                    ),
              ),
            ),
          ),
        ),
      })
    }),
  ).pipe(Layer.provide(platform))

/** Default core verifier, with no optional adapter dependency resolution. */
export const VerificationLive = makeVerificationLive()

/**
 * Verify a generated project at the legacy Promise boundary.
 * @param files - Trusted generated files.
 * @param signal - Optional cancellation propagated to the Effect fiber.
 * @param dependencies - Dependency roots resolved by the importing adapter.
 * @returns Completion after compiler process and temporary directory finalization.
 */
export const verifyMcpFiles = (
  files: readonly ArtifactFile[],
  signal?: AbortSignal,
  dependencies: () => Readonly<Record<string, string>> = () => ({}),
): Promise<void> =>
  Effect.runPromise(
    Effect.gen(function* () {
      const verifier = yield* VerificationService
      yield* verifier.verify(files)
    }).pipe(Effect.provide(makeVerificationLive(dependencies))),
    signal ? { signal } : undefined,
  )
