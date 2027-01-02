/**
 * Renders the offline Scalar API reference: the static viewer files from this
 * package's `templates/scalar`, the pinned `@scalar/api-reference` browser
 * bundle, the canonical `openapi.json` and a small Bun server, verified and
 * zipped. Asset paths come from `AssetLocator` (read per call; default: this
 * package and its declared dependency), and contents from the Layer-owned
 * `ScalarAssetsService` cache. The files are formatted
 * (`scalar-project-format.ts`) before verification, so the verifier and the
 * manifest digests see the bytes that are written. Verification is a
 * caller-supplied port, so this package does not depend on the core compiler.
 */
import type {
  ScalarAssetsServiceShape,
  ScalarGenerationServiceShape,
  ScalarOptions,
} from './scalar.types'
export type { ScalarOptions } from './scalar.types'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { pathToFileURL } from 'node:url'
import { resolveDependencyRoot } from '@specemit/sdk-generator-shared/dependencies.node'
import path from 'node:path'
import * as Cache from 'effect/Cache'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as Exit from 'effect/Exit'
import * as Layer from 'effect/Layer'
import { VerificationService } from '@specemit/sdk-generator-shared/verification.service'
import {
  AssetLocator,
  type AssetLocatorShape,
} from '@specemit/sdk-generator-shared/asset-locator.service'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import {
  formatScalarManifest,
  formatScalarProject,
} from './scalar-project-format'
import { buildArchive } from '@specemit/sdk-generator-shared/generator/artifact-workflows/archive-policy'
import {
  stableJson,
  workflowError,
  type ArtifactWorkflowError,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/core'
import {
  createArtifactManifest,
  safeArtifactName,
  artifactDependencyVersions,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/manifest'
import type {
  CanonicalOpenApi,
  ArtifactFile,
} from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'

/** Immutable offline assets, bounded to successful source identities in an invocation Layer.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class ScalarAssetsService extends Context.Service<
  ScalarAssetsService,
  ScalarAssetsServiceShape
>()('@specemit/ScalarAssetsService') {
  /**
   * Acquire the dependencies and invocation-owned state for offline reference generation.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    const cache = yield* Cache.makeWith(
      (source: string) =>
        Effect.tryPromise({
          /**
           * Run the boundary operation so the owning Effect can translate its exception or rejection.
           * @param signal - Cancellation signal propagated to capable external operations.
           * @returns A Promise resolving to `string`; rejections retain the boundary's error translation.
           */
          try: (signal) =>
            readFile(new URL(source), { encoding: 'utf8', signal }),
          /**
           * Translate the external failure into the owning domain’s typed error while retaining its cause.
           * @param cause - Original failure value retained for typed recovery and diagnostics.
           * @returns The `ArtifactWorkflowError` result.
           */
          catch: (cause) => workflowError(cause, 'generate'),
        }),
      {
        capacity: 8,

        /**
         * Retain successful immutable inputs for one hour and expire failed entries immediately.
         * @param exit - Completion outcome inspected for success, failure or interruption.
         * @returns The `0 | "1 hour"` result.
         */
        timeToLive: (exit) => (Exit.isSuccess(exit) ? '1 hour' : 0),
      },
    )
    return ScalarAssetsService.of({
      /**
       * Read for offline reference generation.
       * @param source - Source data or source identity consumed by this operation.
       * @returns A lazy `Effect.Effect<string, ArtifactWorkflowError, never>`; execution and interruption belong to the caller's runtime.
       */
      read: Effect.fn('scalar.assets.read')((source: string) =>
        observeOperation('scalar.assets.read', Cache.get(cache, source)),
      ),
    })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}

/** Static viewer files copied from `templates/scalar`, in output order. */
const viewerFiles = [
  'index.html',
  'viewer.js',
  'server.ts',
  'SCALAR-LICENSE.txt',
] as const

/** Files that make the reference a project of its own. */
const projectFiles: ReadonlySet<string> = new Set([
  'package.json',
  'tsconfig.json',
  'server.ts',
  'README.md',
])

/**
 * This package's own viewer template location, used by the default `AssetLocator`.
 * @param name - Viewer file name inside `templates/scalar`.
 * @returns The absolute path under this package's installed root.
 * @throws Error - This package's root cannot be resolved from this module.
 */
const defaultViewerLocation = (name: string) =>
  path.join(
    resolveDependencyRoot('@specemit/sdk-generator-scalar', import.meta.url),
    'templates/scalar',
    name,
  )

/**
 * The pinned Scalar browser bundle inside the declared `@scalar/api-reference` dependency.
 * @returns The absolute path of `browser/standalone.js` next to the package entry point.
 * @throws Error - The dependency is not resolvable from this module.
 */
const defaultBundleLocation = () =>
  path.join(
    path.dirname(
      createRequire(import.meta.url).resolve('@scalar/api-reference'),
    ),
    'browser/standalone.js',
  )

/**
 * Read the static viewer files and the browser bundle through the locator and the asset cache.
 * @param locator - Where assets live for this call.
 * @param assets - Layer-owned immutable content cache.
 * @returns The four viewer files in output order and the raw bundle text; fails with `ArtifactWorkflowError`.
 */
const readScalarAssets = Effect.fn('scalar.assets.load')(function* (
  locator: AssetLocatorShape,
  assets: ScalarAssetsServiceShape,
) {
  const files: ArtifactFile[] = yield* Effect.forEach(
    viewerFiles,
    (name) =>
      locator
        .locate({
          family: 'scalar',
          path: name,
          defaultLocation: () => defaultViewerLocation(name),
        })
        .pipe(
          Effect.flatMap((location) =>
            assets.read(pathToFileURL(location).href),
          ),
          Effect.map((content) => ({ path: name, content })),
        ),
    { concurrency: 4 },
  )
  const bundle = yield* locator.locate({
    family: 'scalar',
    path: 'api-reference/standalone.js',
    defaultLocation: defaultBundleLocation,
  })
  const bundleContent = yield* assets.read(pathToFileURL(bundle).href)
  return { files, bundleContent }
})

/**
 * Lazily render a self-contained offline reference with verification supplied by the caller.
 * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
 * @param options - Whether to return the project files; they are type-checked either way.
 * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export const generateScalarReference = Effect.fn('scalar.generate')(
  function* (canonical: CanonicalOpenApi, options: ScalarOptions = {}) {
    const assets = yield* ScalarAssetsService
    const verification = yield* VerificationService
    const locator = yield* AssetLocator
    const { files: planned, bundleContent } = yield* readScalarAssets(
      locator,
      assets,
    )
    planned.push(
      {
        path: 'scalar.js',
        content: bundleContent.replace(/\n\/\/# sourceMappingURL=.*$/, ''),
      },
      { path: 'openapi.json', content: stableJson(canonical.document) },
      {
        path: 'tsconfig.json',
        content: stableJson({
          compilerOptions: {
            target: 'ES2022',
            module: 'ESNext',
            moduleResolution: 'Bundler',
            strict: true,
            skipLibCheck: true,
            noEmit: true,
            types: ['bun-types'],
          },
          include: ['server.ts'],
        }),
      },
      {
        path: 'package.json',
        content: stableJson({
          name: 'generated-scalar-reference',
          private: true,
          type: 'module',
          scripts: { start: 'bun server.ts' },
          engines: { bun: '>=1.3.10' },
          specEmit: {
            scalar: artifactDependencyVersions['@scalar/api-reference'],
          },
        }),
      },
      {
        path: 'README.md',
        content:
          '# API reference\n\nRun `bun start`, then open http://127.0.0.1:3000. Set PORT to select another port. No install is required: the pinned Scalar browser bundle is included locally.\n\nTest Request sends real requests to the server declared in openapi.json. To correct the default API URL, edit its servers entry and reload the viewer. For the Petstore v3 demo, use https://petstore3.swagger.io/api/v3. A 4xx or 5xx response is returned by that API; the viewer preserves its status and body. HTML response previews are sandboxed with scripts disabled.\n\nAuthentication persistence, telemetry, external images, and remote fonts are disabled. Keep the viewer on loopback or deploy behind an authenticated reverse proxy. No project edit token or runtime API credentials are included.\n\nRegenerate from the project revision identified in manifest.json. Prose edits in Spec Emit do not modify the executable contract.\n',
      },
      {
        path: 'compatibility-report.json',
        content: stableJson({ diagnostics: canonical.diagnostics }),
      },
    )
    const { files: checked, formatting: project } =
      yield* formatScalarProject(planned)
    yield* verification.verify(checked)
    const files = checked.filter(
      ({ path }) => options.projectFiles !== false || !projectFiles.has(path),
    )
    const manifest = createArtifactManifest({
      canonical,
      artifactType: 'scalar-reference',
      options: { ...options },
      files,
    })
    const { file, formatting } = yield* formatScalarManifest(
      stableJson(manifest),
      project,
    )
    files.push(file)
    // Empty under `omittedArchive`, which folder-writing callers provide.
    const archive = yield* buildArchive(files, 'scalar')
    return {
      filename: `${safeArtifactName(
        String(
          (
            canonical.document.info as {
              /**
               * Title retained by the offline reference generation contract.
               */
              title?: string
            }
          )?.title ?? 'api',
        ),
      )}-scalar.zip`,
      files,
      manifest,
      diagnostics: canonical.diagnostics,
      formatting,
      archiveBase64: Buffer.from(archive).toString('base64'),
    }
  },
  (program) =>
    observeOperation('scalar.generate', program, 'Info', (result) => ({
      files: result.files.length,
      operations: result.manifest.operationCount,
    })),
)

/** Composes offline rendering with caller-owned validation and immutable asset caches.
 * @see [Typechecked composition and test-Layer examples](../../../../sdk-generator/examples/composition.ts)
 */
export class ScalarGenerationService extends Context.Service<
  ScalarGenerationService,
  ScalarGenerationServiceShape
>()('@specemit/ScalarGenerationService') {
  /**
   * Acquire the dependencies and invocation-owned state for offline reference generation.
   * @returns A lazy Effect yielding the declared result, with failures and required services retained in its type.
   */
  static readonly make = Effect.gen(function* () {
    const assets = yield* ScalarAssetsService
    const verifier = yield* VerificationService
    // Captured with the other dependencies so a Layer-level `AssetLocator.fromRoot` applies to every call.
    const locator = yield* AssetLocator
    return ScalarGenerationService.of({
      /**
       * Generate for offline reference generation.
       * @param canonical - Validated canonical contract retaining source identity, operations and diagnostics.
       * @param options - Whether to return the project files.
       * @returns The computed result under the existing offline reference generation contract.
       */
      generate: (canonical, options) =>
        generateScalarReference(canonical, options).pipe(
          Effect.provideService(ScalarAssetsService, assets),
          Effect.provideService(VerificationService, verifier),
          Effect.provideService(AssetLocator, locator),
        ),
    })
  })

  /**
   * Provide the live domain contract; compose this Layer once per owning invocation.
   */
  static readonly layer = Layer.effect(this, this.make)
}
