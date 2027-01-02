/**
 * Support for the workspace specs: writes a repository into a temporary folder
 * and runs one call of the live `Workspace` service with that folder as the
 * working directory, over the real Node file system.
 */
import * as NodeFileSystem from '@effect/platform-node/NodeFileSystem'
import * as NodePath from '@effect/platform-node/NodePath'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import { WorkingDirectory } from '../../src/services/working-directory'
import { Workspace } from '../../src/services/workspace.service'
import { tempDir, writeFiles } from './files'
import type { RepositoryFiles } from './workspace.types'

/** The live service over the Node platform. */
const live = Workspace.layer.pipe(
  Layer.provide(Layer.merge(NodeFileSystem.layer, NodePath.layer)),
)

/**
 * Write a repository into a temporary folder.
 * @param files - Contents by path; objects are written as JSON.
 * @returns The absolute root, removed when the test's scope closes.
 */
export const repository = Effect.fn('test.repository')(function* (
  files: RepositoryFiles,
) {
  const root = yield* tempDir
  const texts = Object.entries(files).map(([file, content]) => [
    file,
    typeof content === 'string'
      ? content
      : `${JSON.stringify(content, null, 2)}\n`,
  ])
  yield* writeFiles(root, Object.fromEntries(texts))
  return root
})

/**
 * Run a program with the live service at a root.
 * @param root - Working directory for the call.
 * @param program - Program that uses `Workspace`.
 * @returns The program's result.
 */
export const atRoot = <A, E>(
  root: string,
  program: Effect.Effect<A, E, Workspace>,
) =>
  program.pipe(
    Effect.provide(live),
    Effect.provideService(WorkingDirectory, root),
  )

/**
 * Inspect the monorepo at a root.
 * @param root - Working directory for the call.
 * @returns The workspace, or none.
 */
export const inspect = (root: string) =>
  atRoot(
    root,
    Workspace.use((workspace) => workspace.inspect),
  )

/**
 * Inspect a root that must be a monorepo.
 * @param root - Working directory for the call.
 * @returns The workspace; a defect when there is none.
 */
export const inspectSome = (root: string) =>
  inspect(root).pipe(
    Effect.map((found) =>
      Option.getOrThrowWith(found, () => new Error('no workspace was found')),
    ),
  )
