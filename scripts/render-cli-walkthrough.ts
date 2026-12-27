/**
 * Re-renders the landing page's walkthrough video: `bun run
 * render:cli-walkthrough`. It needs the captures from `bun run
 * capture:cli-previews`, copies the six it shows into
 * `scripts/cli-walkthrough/` (a Hyperframes composition), renders it with the
 * pinned `hyperframes` CLI and writes `walkthrough.mp4` and
 * `walkthrough-poster.png` into `apps/docs/public/cli-preview/`. The video is
 * silent and built only from the real transcripts and screenshots in the repo.
 */
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { CommandRunner } from './capture-cli-previews/command-runner.service'
import { WalkthroughRenderer } from './render-cli-walkthrough/walkthrough-renderer.service'

const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)
const runner = CommandRunner.layer.pipe(
  Layer.provide(BunChildProcessSpawner.layer.pipe(Layer.provide(platform))),
)
const services = WalkthroughRenderer.layer.pipe(
  Layer.provideMerge(runner),
  Layer.provideMerge(platform),
)

const program = Effect.gen(function* () {
  const renderer = yield* WalkthroughRenderer
  const files = yield* renderer.render()
  for (const file of files)
    console.log(`${String(file.bytes).padStart(8)}  ${file.path}`)
}).pipe(Effect.provide(services))

BunRuntime.runMain(program)
