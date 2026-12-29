/**
 * Harness for the schema validity specs. It generates the SDK for one fixture
 * under `tests/fixtures/openapi`, writes the TypeScript files to a scoped
 * folder under `tests/__generated__` (ignored by git and by the type-check;
 * inside the package so the generated `zod/v4` import resolves) and imports
 * one resource's `*.schemas.ts` module. The specs then parse real values with
 * the emitted Zod validators instead of matching the emitted text. The folder
 * is removed when the scope closes.
 */
import { fileURLToPath, pathToFileURL } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import type * as z from 'zod/v4'
import { NodeGeneratorPlatform } from '../../src/generator/effect-core/GeneratorPlatform.node'
import {
  contentOf,
  generateFixture,
  rendering,
} from './generated-names-harness'
import type { GeneratedFile } from './generated-names-harness.types'
import type {
  GeneratedResource,
  GeneratedSchemasModule,
  JsonSample,
} from './generated-schemas-harness.types'
export type * from './generated-schemas-harness.types'

/** Folder that holds the generated SDK while a test runs. */
const generatedRoot = fileURLToPath(
  new URL('../__generated__', import.meta.url),
)

/**
 * Tell whether a generated validator accepts a value.
 * @param schema - Validator taken from a generated registry.
 * @param sample - JSON value to parse.
 * @returns True when parsing succeeds.
 */
export const accepts = (schema: z.ZodType, sample: JsonSample): boolean =>
  schema.safeParse(sample).success

/**
 * Write a generated SDK's TypeScript files to a scoped folder.
 * @param files - Generated files with paths relative to the SDK root.
 * @param prefix - Prefix of the folder name under `tests/__generated__`.
 * @returns A lazy scoped Effect yielding the folder's absolute path; needs
 * `FileSystem`, `Path` and a `Scope` that removes the folder.
 */
export const writeGeneratedSdk = Effect.fn('test.writeGeneratedSdk')(function* (
  files: ReadonlyArray<GeneratedFile>,
  prefix: string,
) {
  const fs = yield* FileSystem.FileSystem
  const path = yield* Path.Path
  yield* fs.makeDirectory(generatedRoot, { recursive: true })
  const root = yield* fs.makeTempDirectoryScoped({
    directory: generatedRoot,
    prefix,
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
  return root
})

/**
 * Generate a fixture SDK, write it to disk and import one resource's validators.
 * @param fixture - File name under `tests/fixtures/openapi`.
 * @param resource - Generated resource path without extension, such as `resources/mail/mail`.
 * @param registry - Name of the registry the schemas module exports, such as `mailSchemas`.
 * @returns A lazy scoped Effect yielding the registry and the generated source
 * of the schemas and types files; needs `FileSystem`, `Path`, the generator
 * and a `Scope` that removes the files. A registry the module does not export
 * comes back empty, so the first lookup in the spec fails.
 */
export const importGeneratedSchemas = Effect.fn('test.importGeneratedSchemas')(
  function* (fixture: string, resource: string, registry: string) {
    const path = yield* Path.Path
    const { files } = yield* generateFixture(fixture)
    const root = yield* writeGeneratedSdk(files, 'schema-validity-')
    const entry = pathToFileURL(path.join(root, `${resource}.schemas.ts`)).href
    const module: GeneratedSchemasModule = yield* Effect.promise(
      () => import(/* @vite-ignore */ entry),
    )
    const generated: GeneratedResource = {
      schemas: module[registry] ?? {},
      schemasSource: contentOf(files, `${resource}.schemas.ts`),
      typesSource: contentOf(files, `${resource}.types.ts`),
    }
    return generated
  },
)

/**
 * Run a spec body against one generated resource and remove its files afterwards.
 * @param fixture - File name under `tests/fixtures/openapi`.
 * @param resource - Generated resource path without extension.
 * @param registry - Name of the exported schema registry.
 * @param use - Spec body receiving the imported validators and sources.
 * @returns A lazy Effect with the generator, platform and scope provided.
 */
export const withGeneratedSchemas = (
  fixture: string,
  resource: string,
  registry: string,
  use: (generated: GeneratedResource) => void,
) =>
  importGeneratedSchemas(fixture, resource, registry).pipe(
    Effect.map((generated) => use(generated)),
    Effect.scoped,
    Effect.provide(Layer.merge(NodeGeneratorPlatform, rendering)),
  )
