/**
 * The `PreviewProject` service: builds the `specemit` CLI, creates a temporary
 * project folder and generates every preview target from the Petstore fixture
 * into it, exactly as a user's `specemit generate` would.
 *
 * The folder lives under the repository's git-ignored `build/` directory, not
 * the system temp directory, so everything a run writes stays in the checkout.
 * The folder and the `build/` directory (when this run created it) are removed
 * when the caller's scope closes, after the preview server and the browser,
 * which are scoped later, have stopped.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { OutputFailed } from './capture.errors'
import { generatedTargets } from './capture.views'
import { CommandRunner } from './command-runner.service'
import type { PreviewProjectShape } from './preview-project.types'
export type * from './preview-project.types'

/** Petstore specification the previews are generated from. */
const fixture = 'packages/sdk-generator/fixtures/petstore-v3.json'

/** The checkout this script belongs to. */
const repository = path.resolve(import.meta.dirname, '..', '..')

/**
 * Build the CLI that the preview and the generate run use.
 * @returns Nothing; fails with `CommandFailed` when the build fails or takes over five minutes.
 */
const buildCli = Effect.fn('PreviewProject.buildCli')(function* () {
  const runner = yield* CommandRunner
  yield* Effect.logInfo('Building the CLI')
  yield* runner.run({
    command: process.execPath,
    args: ['run', '--cwd', 'packages/cli', 'build'],
    cwd: repository,
    timeoutMs: 300_000,
  })
})

/**
 * Create `build/` if needed and a unique project folder inside it.
 * @returns The project folder; it, and `build/` when this run created it, are removed when the scope closes.
 */
const makeProject = Effect.fn('PreviewProject.makeProject')(function* () {
  const fs = yield* FileSystem.FileSystem
  const root = path.join(repository, 'build')
  const existed = yield* fs.exists(root)
  yield* fs.makeDirectory(root, { recursive: true })
  // Registered first, so it runs last: the project folder goes before `build/`.
  if (!existed)
    yield* Effect.addFinalizer(() =>
      Effect.ignore(fs.remove(root, { recursive: true })),
    )
  return yield* fs.makeTempDirectoryScoped({
    directory: root,
    prefix: 'cli-previews-',
  })
})

/**
 * Generate every preview target from the Petstore fixture into `<project>/specemit`, the CLI's default output folder.
 * @param project - The temporary project folder, used as the working directory.
 * @returns Nothing; fails with `CommandFailed` when `specemit generate` fails.
 */
const generate = Effect.fn('PreviewProject.generate')(function* (
  project: string,
) {
  const runner = yield* CommandRunner
  yield* Effect.logInfo('Generating every target from the Petstore fixture')
  const targets = generatedTargets.flatMap((target) => ['-t', target])
  yield* runner.run({
    command: 'node',
    args: [
      path.join(repository, 'packages/cli/dist/bin.js'),
      'generate',
      path.join(repository, fixture),
      ...targets,
      '--yes',
      '-o',
      'specemit',
    ],
    cwd: project,
  })
})

/**
 * Build, create the project folder and generate into it.
 * @returns The project's paths; its folder is removed when the scope closes.
 */
const prepareProject = Effect.fn('PreviewProject.prepare')(function* () {
  yield* buildCli()
  const project = yield* makeProject().pipe(
    Effect.mapError(
      (error) => new OutputFailed({ path: repository, detail: error.message }),
    ),
  )
  yield* generate(project)
  return { repository, project, output: path.join(project, 'specemit') }
})

/** Creates the temporary project the preview server serves. */
export class PreviewProject extends Context.Service<
  PreviewProject,
  PreviewProjectShape
>()('specemit/capture/PreviewProject') {
  /** Capture the platform services once; `prepare` runs with them. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<
      FileSystem.FileSystem | CommandRunner
    >()
    const prepare: PreviewProjectShape['prepare'] = () =>
      prepareProject().pipe(Effect.provideContext(services))
    return PreviewProject.of({ repository, prepare })
  })

  /** The live Layer; needs `FileSystem` and `CommandRunner`. */
  static readonly layer = Layer.effect(this, this.make)
}
