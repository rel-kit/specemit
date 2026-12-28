/**
 * The capture workflow: prepare the temporary project, serve it with
 * `specemit preview`, launch Chrome, capture the five views
 * one after another (the page and the server are the shared resource, and a
 * stable capture matters more than speed), and publish the PNGs. Everything
 * acquired here (project folder, preview server, Chrome and its profile) lives
 * in one scope, so the browser stops first, then the server (freeing the port),
 * then the folders are removed, whether the run succeeds, fails or is
 * interrupted.
 */
import * as Effect from 'effect/Effect'
import { loadCaptureOptions } from './capture.config'
import { previewViews } from './capture.views'
import { CaptureOutput } from './capture-output.service'
import { ChromeBrowser } from './chrome-browser.service'
import { PreviewProject } from './preview-project.service'
import { PreviewServer } from './preview-server.service'

/**
 * Run the whole capture.
 * @returns The published files; fails with the first `CaptureError` or a `ConfigError`, after all resources are released.
 */
export const captureCliPreviews = Effect.fn('captureCliPreviews')(function* () {
  const options = yield* loadCaptureOptions
  const project = yield* PreviewProject
  const server = yield* PreviewServer
  const browser = yield* ChromeBrowser
  const output = yield* CaptureOutput
  return yield* Effect.scoped(
    Effect.gen(function* () {
      const paths = yield* project.prepare()
      const { origin } = yield* server.start(paths, options.previewPort)
      const chrome = yield* browser.launch()
      const images = yield* Effect.forEach(previewViews, (view) =>
        chrome
          .capture(origin, view, paths)
          .pipe(Effect.tap(() => Effect.logInfo(`Captured ${view.id}`))),
      )
      return yield* output.publish(project.repository, images)
    }),
  )
})
