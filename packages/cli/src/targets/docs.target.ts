/**
 * The `docs` target: Blume-ready Markdown/MDX documentation. It builds the
 * same documentation model the hosted viewer uses — from a dry-run SDK client
 * (`createClientFromCanonicalProgram`, so pages carry parameters and SDK call
 * examples) and `createDocumentationModel` — and hands it to the core Blume
 * materializer. It only plans files; `OutputWriter.commit` writes them under
 * `docs/`. A generator failure becomes `TargetFailed` (exit 1). `--verify`
 * does not apply: nothing here is compiled.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { createClientFromCanonicalProgram } from '@specemit/sdk-generator-core'
import { materializeBlumeDocumentation } from '@specemit/sdk-generator-core/generator/generate/docs/blume'
import { createDocumentationModel } from '@specemit/sdk-generator-core/generator/generate/docs/model'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import type {
  DocsDependencies,
  DocsTargetOptions,
  DocsTargetShape,
} from './docs.target.types'
import { GeneratorRuntime } from './generator-runtime'
import { defaultPackageName } from './sdk.package-name'
import { issuesFailed, stepFailed } from './target.failure'
import type { TargetPlan } from './target.types'
export type * from './docs.target.types'

/**
 * Build the documentation model from a dry-run SDK client.
 * @param deps - Generator runtime.
 * @param canonical - Canonical specification.
 * @returns The model; `TargetFailed` when the SDK parse or the model fails.
 */
const documentationModel = Effect.fn('DocsTarget.model')(function* (
  deps: DocsDependencies,
  canonical: CanonicalOpenApi,
) {
  yield* deps.runtime.alignLogging
  const output = { format: false, lint: false, path: 'sdk' } as const
  const [client] = yield* createClientFromCanonicalProgram(canonical, {
    client: 'fetch',
    includeTests: false,
    dryRun: true,
    output,
    outputLanguage: 'typescript',
    package: { name: defaultPackageName(canonical) },
  }).pipe(
    Effect.provide(deps.runtime.sdk),
    Effect.mapError(issuesFailed('docs')),
  )
  if (!client)
    return yield* stepFailed(
      'docs',
      'generate',
    )(new Error('The SDK parser returned no client.'))
  return yield* Effect.try({
    // No source file name: JSON and YAML forms of one contract must give the same pages.
    try: () =>
      createDocumentationModel({
        client,
        openApi: canonical.document,
        config: { client: { name: 'fetch' }, name: undefined, output },
      }),
    catch: (cause) =>
      stepFailed(
        'docs',
        'model',
      )(cause instanceof Error ? cause : new Error(String(cause))),
  })
})

/**
 * Plan the Blume documentation folder.
 * @param deps - Generator runtime.
 * @param canonical - Canonical specification.
 * @param options - Title, base path and `blume.config.ts`.
 * @returns The plan; `TargetFailed` when generation or rendering fails.
 */
const plan = Effect.fn('DocsTarget.plan')(
  function* (
    deps: DocsDependencies,
    canonical: CanonicalOpenApi,
    options: DocsTargetOptions,
  ) {
    const model = yield* documentationModel(deps, canonical)
    const files = yield* Effect.try({
      try: () => materializeBlumeDocumentation(model, options),
      catch: (cause) =>
        stepFailed(
          'docs',
          'render',
        )(cause instanceof Error ? cause : new Error(String(cause))),
    })
    return {
      target: 'docs',
      options: {
        title: options.title ?? null,
        basePath: options.basePath ?? null,
        blumeConfig: options.blumeConfig,
      },
      files,
      summary: {
        pages: files.filter((file) => file.path.endsWith('.mdx')).length,
        blumeConfig: options.blumeConfig,
      },
    } satisfies TargetPlan
  },
  (effect) => observeOperation('DocsTarget.plan', effect, 'Debug'),
)

/** Plans the `docs/` folder; see `DocsTargetShape`. */
export class DocsTarget extends Context.Service<DocsTarget, DocsTargetShape>()(
  'specemit/cli/targets/DocsTarget',
  {
    make: Effect.gen(function* () {
      const deps: DocsDependencies = { runtime: yield* GeneratorRuntime }
      return {
        plan: (canonical, options) => plan(deps, canonical, options),
      } satisfies DocsTargetShape
    }),
  },
) {
  /** Live Layer; needs the run's `GeneratorRuntime`. */
  static readonly layer = Layer.effect(this, this.make)
}
