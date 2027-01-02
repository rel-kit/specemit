/**
 * Checks what the setup changed in a project: only the lockfile and the chosen
 * apps among the files that were there, the right dependency range, and two
 * packages that follow the repository.
 */
import path from 'node:path'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Schema from 'effect/Schema'
import { OutputFailed } from '../verify-cli-package/verify.errors'
import type { ProjectContext } from './kind.types'
import { typescript } from './project.files'
import { changedFiles, snapshotProject } from './project'
import type { ProjectSnapshot } from './project.types'

/** The parts of a `package.json` the checks read. */
const Manifest = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    scripts: Schema.optionalKey(Schema.Record(Schema.String, Schema.String)),
    dependencies: Schema.optionalKey(
      Schema.Record(Schema.String, Schema.String),
    ),
    devDependencies: Schema.optionalKey(
      Schema.Record(Schema.String, Schema.String),
    ),
  }),
)

/**
 * Read a package's manifest.
 * @param root - Absolute project root.
 * @param folder - Package folder.
 * @returns Its checked parts; `OutputFailed` when it is missing or not valid.
 */
const readManifest = Effect.fn('Monorepos.readManifest')(function* (
  root: string,
  folder: string,
) {
  const fs = yield* FileSystem.FileSystem
  const file = path.join(root, folder, 'package.json')
  return yield* fs.readFileString(file).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(Manifest)),
    Effect.mapError(
      (error) => new OutputFailed({ path: file, detail: error.message }),
    ),
  )
})

/**
 * Describe a value that is not the expected one.
 * @param what - What was compared.
 * @param actual - Value found.
 * @param expected - Value wanted.
 * @returns One problem, or none.
 */
const differs = (
  what: string,
  actual: string | undefined,
  expected: string,
): ReadonlyArray<string> =>
  actual === expected ? [] : [`${what} is ${actual}, expected ${expected}`]

/**
 * List what the setup got wrong.
 * @param project - Project after the setup.
 * @param before - Snapshot from before it.
 * @returns One line per problem; empty when everything is right.
 */
export const setupProblems = Effect.fn('Monorepos.setupProblems')(function* (
  { kind, root }: ProjectContext,
  before: ProjectSnapshot,
) {
  const apps = kind.viteApp ? ['apps/site', 'apps/web'] : ['apps/web']
  const { lockfile, workspaceRange } = kind.manager
  const expected = [...apps.map((app) => `${app}/package.json`), lockfile]
  const changed = changedFiles(before, yield* snapshotProject(root))
  const sdk = yield* readManifest(root, 'packages/petstore')
  const mcp = yield* readManifest(root, 'packages/mcp')
  const dependencies = yield* Effect.forEach(apps, (app) =>
    Effect.map(readManifest(root, app), (manifest) =>
      differs(
        `${app}: @acme/petstore`,
        manifest.dependencies?.['@acme/petstore'],
        workspaceRange,
      ),
    ),
  )
  return [
    ...differs(
      'The list of changed files',
      changed.join(', '),
      expected.sort().join(', '),
    ),
    ...dependencies.flat(),
    ...differs(
      'packages/mcp: @acme/petstore',
      mcp.dependencies?.['@acme/petstore'],
      workspaceRange,
    ),
    ...[sdk, mcp].flatMap(({ name, scripts, devDependencies }) => [
      ...differs(
        `${name}: check-types`,
        scripts?.['check-types'],
        'tsc --noEmit',
      ),
      ...differs(
        `${name}: typescript`,
        devDependencies?.['typescript'],
        typescript,
      ),
    ]),
  ]
})
