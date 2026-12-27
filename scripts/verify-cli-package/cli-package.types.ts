/** Types for the `CliPackage` service. */
import type * as Effect from 'effect/Effect'
import type { CommandFailed, OutputFailed } from './verify.errors'
import type { PackReport } from './verify.types'

/** Builds, packs and installs the `specemit` package. */
export interface CliPackageShape {
  /**
   * Build the CLI with `bun run --cwd packages/cli build`, unless `VERIFY_SKIP_BUILD` is `true`.
   * @returns Nothing; fails with `CommandFailed` carrying the build output.
   */
  readonly build: () => Effect.Effect<void, CommandFailed>

  /**
   * Pack the CLI with `npm pack`.
   * @param destination - Folder that receives the tarball.
   * @returns The tarball path, its contents and size; fails when `npm pack` fails or reports something unreadable.
   */
  readonly pack: (
    destination: string,
  ) => Effect.Effect<PackReport, CommandFailed | OutputFailed>

  /**
   * Install the tarball into a project with npm, resolving its declared dependencies from the registry.
   * @param project - Folder holding the project's `package.json`.
   * @param tarball - Absolute tarball path.
   * @returns Nothing; fails with `CommandFailed` carrying npm's output.
   */
  readonly install: (
    project: string,
    tarball: string,
  ) => Effect.Effect<void, CommandFailed>
}
