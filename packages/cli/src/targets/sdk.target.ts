/**
 * The `sdk` target behind `specemit sdk`: plans the TypeScript (or JavaScript)
 * SDK folder from the canonical specification. It calls the SDK generator's
 * canonical entry point with `dryRun: true` and reads `generatedArtifacts`, so
 * the generator's destructive writer never runs and nothing touches the disk;
 * `OutputWriter.commit` writes the plan. This file is the only place that maps
 * the CLI's option names (`sdk.schemas.ts`) to generator options. The planned
 * files are formatted through `sdk.format.ts` (Prettier with specemit's
 * options unless `--format` or `--no-format` says otherwise); `--verify` then
 * type-checks the formatted files with the real verifier. A monorepo package
 * (`structure`) gets `// @ts-nocheck` after that. Failures become `TargetFailed` (exit 1).
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { createClientFromCanonicalProgram } from '@specemit/sdk-generator-core'
import { skipTypeCheck } from '@specemit/sdk-generator-core/generator/generate/skipTypeCheck'
import type { CanonicalOpenApi } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import { GeneratorRuntime } from './generator-runtime'
import type { GeneratorRuntimeShape } from './generator-runtime.types'
import { issueDiagnostics } from './generation-issues'
import { withPrettierConfig } from './prettier-config'
import { formatSdkFiles } from './sdk.format'
import { recordedGroupBy } from './sdk.group-by'
import { defaultPackageName } from './sdk.package-name'
import { verificationFiles } from './sdk.verify'
import type {
  SdkDependencies,
  SdkTargetOptions,
  SdkTargetShape,
} from './sdk.target.types'
import { issuesFailed, workflowFailed } from './target.failure'
import type { TargetFile, TargetPlan, TargetRun } from './target.types'
export type * from './sdk.target.types'

/**
 * Generate the SDK in memory.
 * @param runtime - Generator Layers for this run.
 * @param canonical - Canonical specification.
 * @param options - Effective options with the package name resolved.
 * @returns The generator's planned files, in generator order, and its warnings.
 */
const generate = Effect.fn('SdkTarget.generate')(function* (
  runtime: GeneratorRuntimeShape,
  canonical: CanonicalOpenApi,
  options: SdkTargetOptions & { readonly packageName: string },
) {
  yield* runtime.alignLogging
  const [client] = yield* createClientFromCanonicalProgram(canonical, {
    client: options.client,
    includeTests: options.tests,
    dryRun: true,
    grouping: options.groupBy,
    output: { format: false, lint: false, path: 'sdk' },
    outputLanguage: options.language,
    package: {
      name: options.packageName,
      ...(options.structure ? { structure: options.structure } : {}),
    },
  }).pipe(Effect.provide(runtime.sdk), Effect.mapError(issuesFailed('sdk')))
  return {
    files: (client?.generatedArtifacts ?? []).map(
      ({ path, content }): TargetFile => ({ path, content }),
    ),
    diagnostics: issueDiagnostics(client?.issues),
  }
})

/**
 * Run the real verifier over planned files.
 * @param runtime - Generator Layers for this run.
 * @param files - Planned SDK files.
 * @param leaveLine - Whether the written files start with one more line.
 * @returns Completion; `TargetFailed` when type-checking fails or TypeScript is not resolvable.
 */
const verifyFiles = Effect.fn('SdkTarget.verify')(function* (
  runtime: GeneratorRuntimeShape,
  files: ReadonlyArray<TargetFile>,
  leaveLine: boolean,
) {
  yield* Effect.gen(function* () {
    const verification = yield* VerificationService
    yield* verification.verify(verificationFiles(files, leaveLine))
  }).pipe(
    Effect.provide(runtime.verification),
    Effect.mapError(workflowFailed('sdk')),
  )
})

/**
 * Finish the files of a monorepo package, after they were formatted and checked.
 * @param files - Formatted files.
 * @param options - Effective SDK options.
 * @returns The files with type checking turned off inside the TypeScript ones, because apps check them with their own rules, and with the package's Prettier configuration when it needs one.
 */
const packageSource = (
  files: ReadonlyArray<TargetFile>,
  { format, prettierConfig }: SdkTargetOptions,
): ReadonlyArray<TargetFile> =>
  withPrettierConfig(
    files.map(({ path, content }) => ({
      path,
      content: skipTypeCheck({ path, content: String(content) }),
    })),
    prettierConfig === true && format === 'prettier',
  )

/**
 * Plan the SDK folder.
 * @param deps - Services captured when the Layer was built.
 * @param canonical - Canonical specification shared by every target.
 * @param options - Effective SDK options.
 * @param run - Run switches; `verify` type-checks the output.
 * @returns The plan; `TargetFailed` when generation, formatting or verification fails.
 */
const plan = Effect.fn('SdkTarget.plan')(
  function* (
    deps: SdkDependencies,
    canonical: CanonicalOpenApi,
    options: SdkTargetOptions,
    run: TargetRun,
  ) {
    const { runtime } = deps
    const packageName = options.packageName ?? defaultPackageName(canonical)
    const generated = yield* generate(runtime, canonical, {
      ...options,
      packageName,
    })
    // Formatting comes first, so `--verify` type-checks the files that are written.
    const { files: formatted, diagnostics } = yield* formatSdkFiles(
      deps,
      generated.files,
      options.format,
    )
    const inPackage = options.structure !== undefined
    if (run.verify) yield* verifyFiles(runtime, formatted, inPackage)
    const files = inPackage ? packageSource(formatted, options) : formatted
    return {
      target: 'sdk',
      options: {
        client: options.client,
        language: options.language,
        packageName,
        tests: options.tests,
        format: options.format,
        ...recordedGroupBy(options.groupBy),
      },
      files,
      summary: { client: options.client, files: files.length },
      diagnostics: [...generated.diagnostics, ...diagnostics],
    } satisfies TargetPlan
  },
  (effect) => observeOperation('SdkTarget.plan', effect, 'Debug'),
)

/** Plans the SDK folder; see `SdkTargetShape`. */
export class SdkTarget extends Context.Service<SdkTarget, SdkTargetShape>()(
  'specemit/cli/targets/SdkTarget',
  {
    make: Effect.gen(function* () {
      const deps: SdkDependencies = {
        runtime: yield* GeneratorRuntime,
        fs: yield* FileSystem.FileSystem,
        path: yield* Path.Path,
      }
      return {
        plan: (canonical, options, run) => plan(deps, canonical, options, run),
      } satisfies SdkTargetShape
    }),
  },
) {
  /** Live Layer; needs `GeneratorRuntime`, which `session.ts` provides once per run. */
  static readonly layer = Layer.effect(this, this.make)
}
