/**
 * The `PreviewSite` service behind `specemit preview`: composes one view-only
 * Blume site from the manifest into `.specemit/preview/`, finds (or, with
 * `--install`, installs) Blume, and runs `blume dev` or `blume build` on it.
 * The output folder is only read. `serve` has Blume bind `127.0.0.1` and
 * forwards `[::1]` to it (`preview.loopback.ts`), so `localhost` and
 * `127.0.0.1` both answer and nothing listens beyond the loopback interface;
 * it runs until Blume exits or the
 * caller is interrupted; the child process lives in a scope, so an interrupt
 * stops it and frees the port. The Layer captures the platform services,
 * `SpecSource` and `McpTarget` when built.
 */
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import * as Option from 'effect/Option'
import * as Path from 'effect/Path'
import { ChildProcessSpawner } from 'effect/process/ChildProcessSpawner'
import * as Stdio from 'effect/Stdio'
import { observeOperation } from '@specemit/sdk-generator-shared/observability'
import { PreviewFailed, UsageError } from '../errors'
import { SpecSource } from '../services/spec-source.service'
import { WorkingDirectory } from '../services/working-directory'
import { McpTarget } from '../targets/mcp.target'
import { composeFiles } from './preview.compose'
import { installCommand, locateBlume, runForwarded } from './preview.engine'
import { forwardLoopback } from './preview.loopback'
import type { PreviewSiteDeps } from './preview-site.service.types'
import type { PreviewSiteShape, ServeOptions } from './preview.types'
import { writeSite } from './preview.write'
export type * from './preview.types'

/** The loopback address the preview server binds and prints. */
const previewHost = '127.0.0.1'

/**
 * Find Blume, installing it first when `--install` was passed.
 * @param deps - Services.
 * @param install - Whether installing is allowed.
 * @returns Blume's executable; `UsageError` naming the install command when it is missing and not allowed.
 */
const engine = Effect.fn('PreviewSite.engine')(function* (
  deps: PreviewSiteDeps,
  install: boolean,
) {
  const cwd = yield* WorkingDirectory
  const found = yield* locateBlume(deps.fs, deps.path, cwd)
  if (Option.isSome(found)) return found.value
  const command = yield* installCommand(deps.fs, deps.path, cwd)
  if (!install)
    return yield* new UsageError({
      detail: `The preview needs Blume, which is not installed in ${cwd}. Install it with \`${command.display}\`, or run \`specemit preview --install\` to install it now.`,
    })
  const code = yield* runForwarded(
    deps.spawner,
    deps.stdio,
    command.command,
    command.args,
    cwd,
    'install',
  )
  if (code !== 0)
    return yield* new PreviewFailed({
      step: 'install',
      detail: `\`${command.display}\` exited with ${code}`,
    })
  const installed = yield* locateBlume(deps.fs, deps.path, cwd)
  if (Option.isNone(installed))
    return yield* new PreviewFailed({
      step: 'install',
      detail: 'Blume is still not resolvable after installing it',
    })
  return installed.value
})

/**
 * Run `blume build` and copy `dist/` to the destination.
 * @param deps - Services.
 * @param root - Preview folder.
 * @param bin - Blume executable.
 * @param destination - Absolute destination.
 * @param force - Replace a non-empty destination.
 * @returns A lazy build.
 */
const build = Effect.fn('PreviewSite.build')(function* (
  deps: PreviewSiteDeps,
  root: string,
  bin: string,
  destination: string,
  force: boolean,
) {
  const { fs, path } = deps
  const existing = yield* fs
    .readDirectory(destination)
    .pipe(Effect.orElseSucceed(() => []))
  if (existing.length > 0 && !force)
    return yield* new UsageError({
      detail: `${destination} is not empty; choose an empty folder for --build or pass --force.`,
    })
  const code = yield* runForwarded(
    deps.spawner,
    deps.stdio,
    'node',
    [bin, 'build'],
    root,
    'build',
  )
  if (code !== 0)
    return yield* new PreviewFailed({
      step: 'build',
      detail: `blume build exited with ${code}`,
    })
  yield* fs.remove(destination, { recursive: true, force: true }).pipe(
    Effect.andThen(fs.copy(path.join(root, 'dist'), destination)),
    Effect.mapError(
      (error) => new PreviewFailed({ step: 'build', detail: error.message }),
    ),
  )
})

/**
 * Run `blume dev` until it exits or the caller is interrupted.
 * @param deps - Services.
 * @param root - Preview folder.
 * @param bin - Blume executable.
 * @param options - Port and whether to open a browser.
 * @returns Success when Blume exits 0; `PreviewFailed` otherwise.
 */
const serve = Effect.fn('PreviewSite.serve')(function* (
  deps: PreviewSiteDeps,
  root: string,
  bin: string,
  options: ServeOptions,
) {
  const args = [
    bin,
    'dev',
    '--host',
    previewHost,
    '--port',
    String(options.port),
    ...(options.open ? ['--open'] : []),
  ]
  const code = yield* Effect.scoped(
    Effect.andThen(
      forwardLoopback(options.port, previewHost),
      runForwarded(deps.spawner, deps.stdio, 'node', args, root, 'dev'),
    ),
  )
  if (code !== 0)
    return yield* new PreviewFailed({
      step: 'dev',
      detail: `blume dev exited with ${code}`,
    })
})

/** Composes and runs the preview site; see `PreviewSiteShape`. */
export class PreviewSite extends Context.Service<
  PreviewSite,
  PreviewSiteShape
>()('specemit/cli/PreviewSite', {
  make: Effect.gen(function* () {
    const deps: PreviewSiteDeps = {
      fs: yield* FileSystem.FileSystem,
      path: yield* Path.Path,
      spawner: yield* ChildProcessSpawner,
      stdio: yield* Stdio.Stdio,
      specSource: yield* SpecSource,
      mcp: yield* McpTarget,
    }
    return {
      engine: (install) =>
        observeOperation('PreviewSite.engine', engine(deps, install), 'Debug'),
      compose: (input) =>
        composeFiles(deps, input).pipe(
          Effect.tap(({ files }) => writeSite(deps, input.root, files)),
          Effect.map(({ tabs }) => ({ root: input.root, tabs })),
          (effect) => observeOperation('PreviewSite.compose', effect, 'Debug'),
        ),
      serve: (site, bin, options) => serve(deps, site.root, bin, options),
      build: (site, bin, destination, force) =>
        observeOperation(
          'PreviewSite.build',
          build(deps, site.root, bin, destination, force),
          'Debug',
        ),
    } satisfies PreviewSiteShape
  }),
}) {
  /** Live Layer; needs the platform, `SpecSource` and `McpTarget`. */
  static readonly layer = Layer.effect(this, this.make)
}
