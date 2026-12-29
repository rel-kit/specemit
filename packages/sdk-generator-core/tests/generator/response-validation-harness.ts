/**
 * Harness for the response validation spec. It generates the SDK for
 * `response-drifts-from-schema.json`, writes the files to a scoped folder
 * under `tests/__generated__` (ignored by git and by the type-check; inside
 * the package so the generated `zod/v4` import resolves), and imports the
 * generated `index.ts`. The folder is removed when the scope closes. It also
 * builds the stubbed `fetch` whose body violates the contract, a logger that
 * records `warn` reports, and `listPets`/`withSdk`, which the two response
 * validation specs use to make one call and capture how it settles.
 */
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'
import { generateFixture, rendering } from './generated-names-harness'
import type {
  DriftedPet,
  GeneratedSdkConfig,
  GeneratedSdkModule,
  GeneratedValidationError,
  ReportedDetail,
  ValidationMode,
} from './response-validation-harness.types'
export type * from './response-validation-harness.types'

/** Body the stubbed server returns: the required `photoUrls` is missing. */
export const driftedBody: ReadonlyArray<DriftedPet> = [{ id: 1 }]

/** Folder that holds the generated SDK while a test runs. */
const generatedRoot = fileURLToPath(
  new URL('../__generated__', import.meta.url),
)

/**
 * A `fetch` replacement that answers every request with `driftedBody`.
 * @returns A resolved 200 JSON response.
 */
export const driftedFetch = (): Promise<Response> =>
  Promise.resolve(Response.json(driftedBody))

/**
 * Generate the fixture SDK, write it to disk and import its entry module.
 * @returns A lazy scoped Effect yielding the imported module; needs `FileSystem`, `Path` and a `Scope` that removes the files.
 */
export const importGeneratedSdk = Effect.fn('test.importGeneratedSdk')(
  function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    const { files } = yield* generateFixture('response-drifts-from-schema.json')
    yield* fs.makeDirectory(generatedRoot, { recursive: true })
    const root = yield* fs.makeTempDirectoryScoped({
      directory: generatedRoot,
      prefix: 'response-validation-',
    })
    yield* Effect.forEach(
      files.filter((file) => file.path.endsWith('.ts')),
      (file) =>
        Effect.gen(function* () {
          const target = path.join(root, file.path)
          yield* fs.makeDirectory(path.dirname(target), { recursive: true })
          yield* fs.writeFileString(target, file.content)
        }),
      { discard: true },
    )
    const entry = pathToFileURL(path.join(root, 'index.ts')).href
    const module: GeneratedSdkModule = yield* Effect.promise(
      () => import(/* @vite-ignore */ entry),
    )
    return module
  },
)

/** Options shared by every client the spec builds. */
export const transport = {
  baseUrl: 'https://example.test',
  fetch: driftedFetch,
}

/** What a call resolves to when the drifted body is handed back unchanged. */
export const raw = { body: driftedBody, error: undefined }

/**
 * Build a logger that records `warn` calls.
 * @returns The logger and the recorded messages and details.
 */
export const recordingLogger = () => {
  const warnings: Array<{
    message: string
    detail: ReportedDetail | undefined
  }> = []
  const ignore = () => undefined
  const logger: GeneratedSdkConfig['logger'] = {
    debug: ignore,
    error: ignore,
    info: ignore,
    warn: (message, detail) => void warnings.push({ message, detail }),
  }
  return { logger, warnings }
}

/**
 * Call `listPets` on a new client and capture how the call settles.
 * @param sdk - Imported generated module.
 * @param config - Client options for this call.
 * @param mode - Per-call validation mode, when the test passes one.
 * @returns A lazy Effect yielding the resolved body or the rejection, never failing.
 */
export const listPets = (
  sdk: GeneratedSdkModule,
  config: GeneratedSdkConfig,
  mode?: ValidationMode,
) =>
  Effect.promise(() =>
    new sdk.default(config).pets
      .listPets({}, mode === undefined ? {} : { validateResponses: mode })
      .then(
        (body) => ({ body, error: undefined }),
        (error: GeneratedValidationError) => ({ body: undefined, error }),
      ),
  )

/**
 * Run a test body against the imported fixture SDK and remove its files afterwards.
 * @param use - Test body receiving the generated module.
 * @returns A lazy Effect with the generator, platform and scope provided.
 */
export const withSdk = (
  use: (sdk: GeneratedSdkModule) => Effect.Effect<void>,
) =>
  importGeneratedSdk().pipe(
    Effect.flatMap(use),
    Effect.scoped,
    Effect.provide(Layer.merge(NodeGeneratorPlatform, rendering)),
  )
