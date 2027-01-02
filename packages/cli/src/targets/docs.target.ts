/**
 * The `docs` target: a Fumadocs content folder (MDX pages and `meta.json`
 * navigation). It builds the documentation model from a dry-run SDK client
 * (`createClientFromCanonicalProgram`, so pages carry parameters and SDK call
 * examples) with `createDocumentationModel`, and renders it with the core
 * `materializeDocumentationModel`, then formats the pages with the shared
 * `CodeFormatter`. It only plans files; `OutputWriter.commit` writes them under
 * `docs/`. A generator failure becomes `TargetFailed` (exit 1). `--verify`
 * does not apply: nothing here is compiled.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { createClientFromCanonicalProgram } from '@specemit/sdk-generator-core'
import { importFromPackage } from '@specemit/sdk-generator-core/generator/generate/packageStructure.markdown'
import { materializeDocumentationModel } from '@specemit/sdk-generator-core/generator/generate/docs/materialize'
import { createDocumentationModel } from '@specemit/sdk-generator-core/generator/generate/docs/model'
import { objectValue } from '@specemit/sdk-generator-shared/artifact-views'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import type {
  DocsDependencies,
  DocsTargetOptions,
  DocsTargetShape,
} from './docs.target.types'
import { formatPlannedFiles } from './format-files'
import { issueDiagnostics } from './generation-issues'
import { GeneratorRuntime } from './generator-runtime'
import { recordedGroupBy } from './sdk.group-by'
import { defaultPackageName } from './sdk.package-name'
import { issuesFailed, stepFailed } from './target.failure'
import type { TargetPlan } from './target.types'
export type * from './docs.target.types'

/**
 * Files of the model to write, by their path below `docs/`. The model also
 * renders the plain Markdown guide that ships inside an SDK package, which
 * the pages under `reference/` already cover.
 */
const contentFile = /^docs\/(reference\/.+)$/

/**
 * The document the pages are written from.
 * @param document - Canonical OpenAPI document.
 * @param title - Title that replaces the API title, if any.
 * @returns The document, with its `info.title` replaced when a title is given.
 */
const withTitle = (
  document: CanonicalOpenApi['document'],
  title: string | undefined,
): CanonicalOpenApi['document'] =>
  title === undefined
    ? document
    : { ...document, info: { ...objectValue(document.info), title } }

/**
 * Build the documentation model from a dry-run SDK client.
 * @param deps - Generator runtime.
 * @param canonical - Canonical specification.
 * @param options - Title that replaces the API title on the pages, if any, and the SDK's method grouping.
 * @returns The model and the SDK parser's warnings; `TargetFailed` when the SDK parse or the model fails.
 */
const documentationModel = Effect.fn('DocsTarget.model')(function* (
  deps: DocsDependencies,
  canonical: CanonicalOpenApi,
  options: DocsTargetOptions,
) {
  yield* deps.runtime.alignLogging
  const output = { format: false, lint: false, path: 'sdk' } as const
  const [client] = yield* createClientFromCanonicalProgram(canonical, {
    client: 'fetch',
    includeTests: false,
    dryRun: true,
    grouping: options.groupBy,
    output,
    outputLanguage: 'typescript',
    package: { name: options.packageName ?? defaultPackageName(canonical) },
  }).pipe(
    Effect.provide(deps.runtime.sdk),
    Effect.mapError(issuesFailed('docs')),
  )
  if (!client)
    return yield* stepFailed(
      'docs',
      'generate',
    )(new Error('The SDK parser returned no client.'))
  const diagnostics = issueDiagnostics(client.issues)
  const model = yield* Effect.try({
    // No source file name: JSON and YAML forms of one contract must give the same pages.
    try: () =>
      createDocumentationModel({
        client,
        openApi: withTitle(canonical.document, options.title),
        config: {
          client: { name: 'fetch' },
          grouping: options.groupBy,
          name: undefined,
          output,
        },
      }),
    catch: (cause) =>
      stepFailed(
        'docs',
        'model',
      )(cause instanceof Error ? cause : new Error(String(cause))),
  })
  return { model, diagnostics }
})

/**
 * Plan the documentation folder.
 * @param deps - Generator runtime.
 * @param canonical - Canonical specification.
 * @param options - Title, the SDK's method grouping and the package the examples import.
 * @returns The plan; `TargetFailed` when generation or rendering fails.
 */
const plan = Effect.fn('DocsTarget.plan')(
  function* (
    deps: DocsDependencies,
    canonical: CanonicalOpenApi,
    options: DocsTargetOptions,
  ) {
    const { model, diagnostics } = yield* documentationModel(
      deps,
      canonical,
      options,
    )
    const rendered = yield* Effect.try({
      try: () =>
        materializeDocumentationModel(model).artifacts.flatMap((file) => {
          const path = contentFile.exec(file.path)?.[1]
          if (path === undefined) return []
          const content =
            options.packageName === undefined
              ? file.content
              : importFromPackage(file.content, options.packageName)
          return [{ path, content }]
        }),
      catch: (cause) =>
        stepFailed(
          'docs',
          'render',
        )(cause instanceof Error ? cause : new Error(String(cause))),
    })
    const { files, diagnostics: formatting } = yield* formatPlannedFiles(
      'docs',
      rendered,
    )
    return {
      target: 'docs',
      options: {
        title: options.title ?? null,
        ...recordedGroupBy(options.groupBy),
      },
      files,
      summary: {
        pages: files.filter((file) => file.path.endsWith('.mdx')).length,
      },
      diagnostics: [...diagnostics, ...formatting],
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
