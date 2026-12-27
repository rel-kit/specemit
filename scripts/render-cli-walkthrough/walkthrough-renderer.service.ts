/**
 * The `WalkthroughRenderer` service behind `bun run render:cli-walkthrough`.
 * It copies the light or dark captures the film shows from the landing page's
 * public folder into the composition (`scripts/cli-walkthrough/assets/`,
 * git-ignored), writes `data.js` from the real transcripts, renders the
 * composition with the pinned `hyperframes` CLI to
 * `apps/docs/public/cli-preview/walkthrough.mp4` (H.264, silent, CRF 22) and
 * takes the poster frame, in the same 1600×1000, from the browser scene. The
 * poster comes from a temporary folder removed when the scope closes.
 */
import path from 'node:path'
import * as Context from 'effect/Context'
import * as Effect from 'effect/Effect'
import * as FileSystem from 'effect/FileSystem'
import * as Layer from 'effect/Layer'
import { OutputFailed } from '../capture-cli-previews/capture.errors'
import { CommandRunner } from '../capture-cli-previews/command-runner.service'
import { dataScript, walkthroughShots } from './walkthrough.data'
import type {
  RenderedFile,
  WalkthroughRendererShape,
} from './walkthrough.types'

/** The pinned CLI, as in `scripts/cli-walkthrough/package.json`. */
const hyperframes = 'hyperframes@0.9.56'
/** Second of the film the poster is taken at: the Scalar view in the browser scene. */
const posterSecond = '30.9'

const repository = path.resolve(import.meta.dirname, '..', '..')
const project = path.join(repository, 'scripts/cli-walkthrough')
const publicDir = path.join(repository, 'apps/docs/public/cli-preview')

/** Map a platform error to an `OutputFailed` for `file`. */
const failed = (file: string) => (error: { readonly message: string }) =>
  new OutputFailed({ path: file, detail: error.message })

/** Run the pinned Hyperframes CLI in the composition folder. */
const hyperframesRun = Effect.fn('WalkthroughRenderer.hyperframes')(function* (
  args: ReadonlyArray<string>,
) {
  const runner = yield* CommandRunner
  return yield* runner.run({
    command: 'npx',
    args: ['--yes', hyperframes, ...args],
    cwd: project,
    timeoutMs: 600_000,
  })
})

/**
 * Copy the captures the film shows into the composition and write `data.js`.
 * @returns Nothing; fails with `OutputFailed` when a capture or a transcript is missing.
 */
const prepareInputs = Effect.fn('WalkthroughRenderer.prepare')(function* () {
  const fs = yield* FileSystem.FileSystem
  yield* fs
    .makeDirectory(path.join(project, 'assets/shots'), { recursive: true })
    .pipe(Effect.mapError(failed('assets/shots')))
  for (const shot of walkthroughShots()) {
    const source = path.join(publicDir, path.basename(shot.src))
    yield* fs
      .copyFile(source, path.join(project, shot.src))
      .pipe(
        Effect.mapError(
          failed(`${source} (run bun run capture:cli-previews first)`),
        ),
      )
  }
  const lines = (name: string) =>
    fs.readFileString(path.join(project, 'transcripts', name)).pipe(
      Effect.map((text) => text.split('\n').filter((line) => line !== '')),
      Effect.mapError(failed(name)),
    )
  const [files, preview] = yield* Effect.all([
    lines('generated-files.txt'),
    lines('preview.txt'),
  ])
  yield* fs
    .writeFileString(path.join(project, 'data.js'), dataScript(files, preview))
    .pipe(Effect.mapError(failed('data.js')))
})

/** Take the poster frame into a temporary folder and publish it. */
const takePoster = Effect.fn('WalkthroughRenderer.poster')(function* () {
  const fs = yield* FileSystem.FileSystem
  const stills = yield* fs
    .makeTempDirectoryScoped({ prefix: 'walkthrough-poster-' })
    .pipe(Effect.mapError(failed('temporary folder')))
  yield* hyperframesRun([
    'snapshot',
    '--at',
    posterSecond,
    '--no-end',
    '-o',
    stills,
  ])
  const names = yield* fs
    .readDirectory(stills)
    .pipe(Effect.mapError(failed(stills)))
  const still = names.find((name) => name.endsWith('.png'))
  if (still === undefined)
    return yield* new OutputFailed({
      path: stills,
      detail: 'the snapshot wrote no PNG',
    })
  const bytes = yield* fs
    .readFile(path.join(stills, still))
    .pipe(Effect.mapError(failed(still)))
  // Written fresh, so the file gets normal permissions rather than the temporary folder's 0600.
  yield* fs
    .writeFile(path.join(publicDir, 'walkthrough-poster.png'), bytes)
    .pipe(Effect.mapError(failed('walkthrough-poster.png')))
})

/** Size of a published file. */
const sizeOf = (name: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem
    const info = yield* fs
      .stat(path.join(publicDir, name))
      .pipe(Effect.mapError(failed(name)))
    const file: RenderedFile = {
      path: `apps/docs/public/cli-preview/${name}`,
      bytes: Number(info.size),
    }
    return file
  })

/** Prepare, render the MP4, take the poster, report both files. */
const renderWalkthrough = Effect.fn('WalkthroughRenderer.render')(function* () {
  yield* prepareInputs()
  yield* Effect.logInfo('Rendering the walkthrough')
  const video = path.join(publicDir, 'walkthrough.mp4')
  yield* hyperframesRun(['render', '-o', video, '--crf', '22', '--quiet'])
  yield* Effect.scoped(takePoster())
  return yield* Effect.all([
    sizeOf('walkthrough.mp4'),
    sizeOf('walkthrough-poster.png'),
  ])
})

/** Renders the walkthrough. */
export class WalkthroughRenderer extends Context.Service<
  WalkthroughRenderer,
  WalkthroughRendererShape
>()('specemit/render/WalkthroughRenderer') {
  /** Capture the platform services once; `render` runs with them. */
  static readonly make = Effect.gen(function* () {
    const services = yield* Effect.context<
      FileSystem.FileSystem | CommandRunner
    >()
    const render: WalkthroughRendererShape['render'] = () =>
      renderWalkthrough().pipe(Effect.provideContext(services))
    return WalkthroughRenderer.of({ render })
  })

  /** The live Layer; needs `FileSystem` and `CommandRunner`. */
  static readonly layer = Layer.effect(this, this.make)
}
