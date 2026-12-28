/**
 * Regenerates the `specemit preview` screenshots used by the landing page and
 * the guide: `bun run capture:cli-previews`. It builds the CLI, generates every
 * target from the Petstore fixture into a temporary project, serves it with
 * `specemit preview` and photographs the five views at 1440×1000 with headless
 * Chrome, writing `<view>.png` into `apps/docs/public/cli-preview/` (every
 * view) and `apps/guide/public/cli-preview/` (docs, scalar, mcp, postman).
 *
 * Options (environment): `CHROME_PATH` for a Chrome other than the macOS
 * default, `CAPTURE_PREVIEW_PORT` for a fixed preview port. Nothing is left
 * running or on disk afterwards. The program is in `capture-cli-previews/`.
 */
import * as BunChildProcessSpawner from '@effect/platform-bun/BunChildProcessSpawner'
import * as BunFileSystem from '@effect/platform-bun/BunFileSystem'
import * as BunPath from '@effect/platform-bun/BunPath'
import * as BunRuntime from '@effect/platform-bun/BunRuntime'
import * as Effect from 'effect/Effect'
import * as Layer from 'effect/Layer'
import { captureCliPreviews } from './capture-cli-previews/capture.workflow'
import { CaptureOutput } from './capture-cli-previews/capture-output.service'
import { ChromeBrowser } from './capture-cli-previews/chrome-browser.service'
import { CommandRunner } from './capture-cli-previews/command-runner.service'
import { PreviewProject } from './capture-cli-previews/preview-project.service'
import { PreviewServer } from './capture-cli-previews/preview-server.service'

/** Bun's file system and paths. */
const platform = Layer.mergeAll(BunFileSystem.layer, BunPath.layer)
/** Runs the CLI build and `specemit generate`. */
const runner = CommandRunner.layer.pipe(
  Layer.provide(BunChildProcessSpawner.layer.pipe(Layer.provide(platform))),
)
/** Everything the capture workflow needs. */
const services = Layer.mergeAll(
  PreviewProject.layer,
  PreviewServer.layer,
  ChromeBrowser.layer,
  CaptureOutput.layer,
).pipe(Layer.provideMerge(runner), Layer.provideMerge(platform))

/** Capture every view, then print one line per written image. */
const program = captureCliPreviews().pipe(
  Effect.flatMap((files) =>
    Effect.forEach(files, (file) =>
      Effect.sync(() =>
        console.log(
          `${file.status.padEnd(9)} ${file.sha256.slice(0, 12)} ${String(file.bytes).padStart(7)}  ${file.path}`,
        ),
      ),
    ),
  ),
  Effect.provide(services),
)

BunRuntime.runMain(program)
