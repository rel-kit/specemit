/**
 * The `TempWorkspace` service: the temporary folders the verification installs
 * and runs the packed CLI in. The root is a scoped directory under the system
 * temporary folder (resolved through its real path, so `/var` and `/private/var`
 * compare equal), holding `pack/` for the tarball and an empty `project/` with
 * a minimal `package.json`. `isolation` proves the project cannot resolve
 * anything from the monorepo: Node and Bun find packages by walking up from the
 * importing file, so no ancestor of the project may hold a `node_modules` or a
 * `package.json`, and the project may not sit inside the repository.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { OutputFailed } from './verify.errors'
import type { Workspace } from './verify.types'
import type { TempWorkspaceShape } from './workspace.types'
export type * from './workspace.types'

/** The project's `package.json`: private, ESM, no dependencies until the install. */
const projectManifest = `${JSON.stringify(
  {
    name: 'specemit-verify-project',
    version: '0.0.0',
    private: true,
    type: 'module',
  },
  null,
  2,
)}\n`

/**
 * Create the temporary root and its two folders.
 * @returns The workspace; the root is deleted when the scope closes.
 */
const createWorkspace = Effect.fn('TempWorkspace.create')(function* () {
  const fs = yield* FileSystem.FileSystem
  const created = yield* fs.makeTempDirectoryScoped({
    prefix: 'specemit-verify-',
  })
  const root = yield* fs.realPath(created)
  const pack = path.join(root, 'pack')
  const project = path.join(root, 'project')
  yield* fs.makeDirectory(pack)
  yield* fs.makeDirectory(project)
  yield* fs.writeFileString(path.join(project, 'package.json'), projectManifest)
  return { root, pack, project } satisfies Workspace
})

/**
 * Ancestors of a folder, nearest first, up to the file system root.
 * @param start - Absolute folder.
 * @returns Each parent folder.
 */
const ancestors = (start: string): ReadonlyArray<string> => {
  const parent = path.dirname(start)
  return parent === start ? [] : [parent, ...ancestors(parent)]
}

/**
 * Find what could let the project resolve packages outside its own `node_modules`.
 * @param workspace - The folders.
 * @param repository - Absolute repository root.
 * @returns Problems, one per line; empty when the project is isolated.
 */
const findLeaks = Effect.fn('TempWorkspace.isolation')(
  function* (workspace: Workspace, repository: string) {
    const fs = yield* FileSystem.FileSystem
    const problems: Array<string> = []
    if (workspace.project.startsWith(repository))
      problems.push(`the project ${workspace.project} is inside ${repository}`)
    for (const folder of ancestors(workspace.project)) {
      for (const name of ['node_modules', 'package.json']) {
        if (yield* fs.exists(path.join(folder, name)))
          problems.push(`${path.join(folder, name)} exists above the project`)
      }
    }
    return problems
  },
  Effect.mapError(
    (error) => new OutputFailed({ path: 'isolation', detail: error.message }),
  ),
)

/** Creates and inspects the verification's temporary folders. */
export class TempWorkspace extends Context.Service<
  TempWorkspace,
  TempWorkspaceShape
>()('specemit/verify/TempWorkspace') {
  /** Capture the file system once; both operations run with it. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<FileSystem.FileSystem>()
    const create: TempWorkspaceShape['create'] = () =>
      createWorkspace().pipe(
        Effect.provideContext(services),
        Effect.mapError(
          (error) =>
            new OutputFailed({
              path: 'temporary folder',
              detail: error.message,
            }),
        ),
      )
    const isolation: TempWorkspaceShape['isolation'] = (
      workspace,
      repository,
    ) => findLeaks(workspace, repository).pipe(Effect.provideContext(services))
    return TempWorkspace.of({ create, isolation })
  })

  /** The live Layer; needs `FileSystem`. */
  static readonly layer = Layer.effect(this, this.make)
}
