/**
 * Harness for the response validation spec. It generates the SDK for
 * `response-drifts-from-schema.json`, writes the files to a scoped folder
 * under `tests/__generated__` (ignored by git and by the type-check; inside
 * the package so the generated `zod/v4` import resolves), and imports the
 * generated `index.ts`. The folder is removed when the scope closes. It also
 * builds the stubbed `fetch` whose body violates the contract.
 */
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Path from 'effect/Path'
import { generateFixture } from './generated-names-harness'
import type {
  DriftedPet,
  GeneratedSdkModule,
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
