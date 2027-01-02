/**
 * The `scalar` target behind `specemit scalar`: plans the offline Scalar API
 * reference (viewer, pinned browser bundle, `openapi.json`, README and the
 * generator's `manifest.json`) from `ScalarGenerationService`, using its `files`
 * and never its zip. With `--no-server` the Bun `server.ts` is left out; every
 * other file keeps the generator's exact bytes (the generator formats them
 * itself, before it verifies and hashes them). `--verify` swaps the accepting
 * verifier for the real one. Failures become `TargetFailed` (exit 1).
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { ScalarGenerationService } from '@specemit/sdk-generator-scalar'
import {
  ArchivePolicy,
  omittedArchive,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/archive-policy'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { formattingDiagnostics } from './format-files'
import { GeneratorRuntime } from './generator-runtime'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import type {
  ScalarTargetOptions,
  ScalarTargetShape,
} from './scalar.target.types'
import { workflowFailed } from './target.failure'
import type { TargetPlan, TargetRun } from './target.types'
export type * from './scalar.target.types'

/**
 * Plan the Scalar folder.
 * @param runtime - Generator Layers for this run.
 * @param canonical - Canonical specification shared by every target.
 * @param options - Effective Scalar options.
 * @param run - Run switches; `verify` uses the real verifier.
 * @returns The plan; `TargetFailed` when rendering or verification fails.
 */
const plan = Effect.fn('ScalarTarget.plan')(
  function* (
    runtime: GeneratorRuntimeShape,
    canonical: CanonicalOpenApi,
    options: ScalarTargetOptions,
    run: TargetRun,
  ) {
    const projectFiles = options.projectFiles !== false
    const server = options.server && projectFiles
    const result = yield* Effect.gen(function* () {
      const scalar = yield* ScalarGenerationService
      return yield* scalar.generate(
        canonical,
        projectFiles ? undefined : { projectFiles },
      )
    }).pipe(
      Effect.provide(runtime.scalar(run.verify)),
      // Only `files` is used, so the generator builds no zip and applies no archive limit.
      Effect.provideService(ArchivePolicy, omittedArchive),
      Effect.mapError(workflowFailed('scalar')),
    )
    const files = result.files.filter(
      (file) => server || file.path !== 'server.ts',
    )
    const diagnostics = formattingDiagnostics('scalar', result.formatting)
    return {
      target: 'scalar',
      options: { server },
      files,
      summary: { server, files: files.length },
      ...(diagnostics.length > 0 ? { diagnostics } : {}),
    } satisfies TargetPlan
  },
  (effect) => observeOperation('ScalarTarget.plan', effect, 'Debug'),
)

/** Plans the Scalar reference; see `ScalarTargetShape`. */
export class ScalarTarget extends Context.Service<
  ScalarTarget,
  ScalarTargetShape
>()('specemit/cli/targets/ScalarTarget', {
  make: Effect.gen(function* () {
    const runtime = yield* GeneratorRuntime
    return {
      plan: (canonical, options, run) => plan(runtime, canonical, options, run),
    } satisfies ScalarTargetShape
  }),
}) {
  /** Live Layer; needs `GeneratorRuntime`, which `session.ts` provides once per run. */
  static readonly layer = Layer.effect(this, this.make)
}
