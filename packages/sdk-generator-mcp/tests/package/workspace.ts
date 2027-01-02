/**
 * Harness that puts a generated MCP package, its SDK package and the standalone
 * project of one contract on disk, as a monorepo would hold them: the SDK is
 * linked into the MCP package's `node_modules`. The scoped folder is under
 * `tests/__generated__` (ignored by git), inside this package, so third-party
 * imports resolve to the repository's installed dependencies.
 */
import { fileURLToPath } from 'node:url'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { createClientFromCanonicalProgram } from '@specemit/sdk-generator-core'
import { NodeGeneratorPlatform } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorPlatform.node'
import { makeGeneratorLive } from '@specemit/sdk-generator-core/generator/effect-core/GeneratorRuntime'
import { skipTypeCheck } from '@specemit/sdk-generator-core/generator/generate/skipTypeCheck'
import type { ArtifactFile } from '@specemit/sdk-generator-shared/generator/artifact-workflows/types'
import { canonicalizeSpecification } from '@specemit/sdk-generator-specification'
import { generateFixture } from '../generation/harness'
import type {
  GeneratedPackages,
  PackageManager,
  Workspace,
} from './workspace.types'

/** Petstore contract of the generator package, seen from this package's fixtures. */
export const petstore = '../../../sdk-generator/fixtures/petstore-v3.json'

/** Name of the SDK package in every spec. */
export const sdkName = '@acme/petstore'

/** Folder that holds the packages while a test runs. */
const generatedRoot = fileURLToPath(
  new URL('../__generated__', import.meta.url),
)

/**
 * Build the package options of a spec.
 * @param packageManager - Package manager of the repository.
 * @returns MCP options that select the package structure.
 */
export const packageOptions = (packageManager: PackageManager) => ({
  package: {
    name: '@acme/mcp',
    sdk: { name: sdkName, dependencyRange: 'workspace:*' as const },
    packageManager,
    typeCheckScript: 'check-types',
  },
})

/**
 * Generate the SDK package the way the `sdk` target does.
 * @param fixture - File name under `tests/fixtures`.
 * @returns A lazy Effect yielding its files, with type checking turned off inside them.
 */
const generateSdk = Effect.fn('test.generateSdk')(function* (fixture: string) {
  const fs = yield* FileSystem.FileSystem
  const content = yield* fs.readFileString(
    fileURLToPath(new URL(`../fixtures/${fixture}`, import.meta.url)),
  )
  const canonical = yield* canonicalizeSpecification({
    content,
    filename: fixture,
  })
  const [client] = yield* createClientFromCanonicalProgram(canonical, {
    client: 'fetch',
    dryRun: true,
    output: { format: false, lint: false, path: 'sdk' },
    package: { name: sdkName, structure: {} },
  })
  return (client?.generatedArtifacts ?? []).map(
    (file): ArtifactFile => ({ path: file.path, content: skipTypeCheck(file) }),
  )
})

/**
 * Generate both packages and the standalone project of one contract.
 * @param fixture - File name under `tests/fixtures`.
 * @param packageManager - Package manager of the repository.
 * @returns A lazy Effect yielding the files; generation failures are defects of the test.
 */
export const generatePackages = (
  fixture: string,
  packageManager: PackageManager,
) =>
  Effect.gen(function* () {
    const mcp = yield* generateFixture(fixture, packageOptions(packageManager))
    const standalone = yield* generateFixture(fixture)
    const sdk = yield* generateSdk(fixture)
    return {
      sdk,
      mcp: mcp.files,
      standalone: standalone.files,
    } satisfies GeneratedPackages
  }).pipe(
    Effect.provide(
      Layer.merge(
        NodeGeneratorPlatform,
        makeGeneratorLive(NodeGeneratorPlatform),
      ),
    ),
    Effect.orDie,
  )

/**
 * Write the packages to a scoped folder and link the SDK.
 * @param packages - Generated files.
 * @returns A lazy scoped Effect yielding the folders; the scope removes them.
 */
export const writeWorkspace = (packages: GeneratedPackages) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const path = yield* Path.Path
    yield* fs.makeDirectory(generatedRoot, { recursive: true })
    const root = yield* fs.makeTempDirectoryScoped({
      directory: generatedRoot,
      prefix: 'mcp-package-',
    })
    for (const [folder, files] of Object.entries(packages))
      for (const file of files) {
        const target = path.join(root, folder, file.path)
        yield* fs.makeDirectory(path.dirname(target), { recursive: true })
        yield* fs.writeFileString(target, file.content)
      }
    const scope = path.join(root, 'mcp/node_modules/@acme')
    yield* fs.makeDirectory(scope, { recursive: true })
    yield* fs.symlink(path.join(root, 'sdk'), path.join(scope, 'petstore'))
    return {
      root,
      mcp: path.join(root, 'mcp'),
      standalone: path.join(root, 'standalone'),
    } satisfies Workspace
  }).pipe(Effect.provide(NodeGeneratorPlatform), Effect.orDie)
