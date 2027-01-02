/**
 * The `Workspace` service: everything the CLI knows about the monorepo whose
 * root is the `WorkingDirectory`. `inspect` describes it, the two `prepare`
 * methods return edits without touching the disk, and `write` applies one
 * edit in a single step. The Layer captures `FileSystem` and `Path` when
 * built; the working directory is read on each call.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Path from 'effect/Path'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { WorkingDirectory } from './working-directory'
import { inspectRoot } from './workspace.inspect'
import {
  prepareDependency,
  prepareEntries,
  writeEdit,
} from './workspace.prepare'
import type { WorkspaceDeps, WorkspaceShape } from './workspace.types'
export type * from './workspace.types'

/** Reads and edits the monorepo in the working directory; see `WorkspaceShape`. */
export class Workspace extends Context.Service<Workspace, WorkspaceShape>()(
  'specemit/cli/Workspace',
  {
    make: Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem
      const path = yield* Path.Path

      /** The platform services with the root of the current call. */
      const atRoot = Effect.map(
        WorkingDirectory,
        (cwd): WorkspaceDeps => ({ fs, path, root: path.resolve(cwd) }),
      )

      return {
        inspect: observeOperation(
          'Workspace.inspect',
          Effect.flatMap(atRoot, (deps) => inspectRoot(deps)),
          'Debug',
        ),
        prepareEntries: (workspace, folders) =>
          observeOperation(
            'Workspace.prepareEntries',
            Effect.flatMap(atRoot, (deps) =>
              prepareEntries(deps, workspace, folders),
            ),
            'Debug',
          ),
        prepareDependency: (workspace, member, packageName) =>
          observeOperation(
            'Workspace.prepareDependency',
            Effect.flatMap(atRoot, (deps) =>
              prepareDependency(deps, workspace, member, packageName),
            ),
            'Debug',
          ),
        write: (edit) =>
          observeOperation(
            'Workspace.write',
            Effect.flatMap(atRoot, (deps) => writeEdit(deps, edit)),
            'Debug',
          ),
      } satisfies WorkspaceShape
    }),
  },
) {
  /** Live Layer; needs the platform `FileSystem` and `Path`. */
  static readonly layer = Layer.effect(this, this.make)
}
